import { getPostgresPool, postgresActive } from './postgres'

const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Freetown', weekday: 'short', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function closingCutoff(now: Date) {
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({ type, value }) => [type, value]))
  if (['Sat', 'Sun'].includes(parts.weekday) || parts.hour !== '16' ||
      Number(parts.minute) < 30 || Number(parts.minute) > 34) return null
  // Freetown operates on UTC throughout the year.
  return parts.year + '-' + parts.month + '-' + parts.day + 'T16:30:00Z'
}

let completed: string | undefined
let running = false

export async function runClosingCheckout(now = new Date()) {
  const cutoff = closingCutoff(now)
  if (!cutoff || completed === cutoff || running || !postgresActive()) return
  running = true
  try {
    const db = await getPostgresPool().connect()
    try {
      await db.query('BEGIN')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-closing-checkout'))")
      await db.query(`CREATE TABLE IF NOT EXISTS command_desk_closing_runs (
        cutoff timestamptz PRIMARY KEY,
        recorded_at timestamptz NOT NULL DEFAULT now()
      )`)
      const run = await db.query('INSERT INTO command_desk_closing_runs(cutoff) VALUES($1) ON CONFLICT DO NOTHING', [cutoff])
      if (run.rowCount) {
        // Serialize with the existing manual staff presence writer before reading latest events.
        await db.query(`SELECT p.member_id FROM staff_profiles p JOIN LATERAL (
          SELECT status,recorded_at FROM staff_presence_events WHERE member_id=p.member_id
          ORDER BY recorded_at DESC,id DESC LIMIT 1
        ) e ON e.status='at_hub' AND e.recorded_at BETWEEN ($1::timestamptz - interval '16 hours 30 minutes') AND $1
        WHERE p.active ORDER BY p.member_id FOR UPDATE OF p`, [cutoff])
        const staff = await db.query(`INSERT INTO staff_presence_events(member_id,status,purpose,recorded_at,recorded_by)
          SELECT p.member_id,'checked_out','Automatic end-of-day checkout',$1,'automatic_closing'
          FROM staff_profiles p JOIN LATERAL (
            SELECT status,recorded_at FROM staff_presence_events WHERE member_id=p.member_id
            ORDER BY recorded_at DESC,id DESC LIMIT 1
          ) e ON true
          WHERE p.active AND e.status='at_hub' AND e.recorded_at BETWEEN ($1::timestamptz - interval '16 hours 30 minutes') AND $1`, [cutoff])
        const visitors = await db.query(`WITH closed AS (
          UPDATE visitor_visits SET status='checked_out',checked_out_at=$1,updated_at=now()
          WHERE status='checked_in' AND checked_out_at IS NULL AND checked_in_at<=$1
          RETURNING id
        )
        INSERT INTO visitor_events(id,visit_id,event_type,occurred_at,source)
        SELECT 'vev-' || gen_random_uuid()::text,id,'checked_out',$1,'automatic_closing' FROM closed`, [cutoff])
        await db.query('COMMIT')
        console.info('Command Desk automatic checkout', { cutoff, staff: staff.rowCount, visitors: visitors.rowCount })
      } else await db.query('COMMIT')
      completed = cutoff
    } catch (error) {
      await db.query('ROLLBACK')
      throw error
    } finally {
      db.release()
    }
  } finally {
    running = false
  }
}
