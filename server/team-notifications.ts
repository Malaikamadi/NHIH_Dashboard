import { createHash } from 'node:crypto'
import { getPostgresPool, postgresActive } from './postgres'
import { HttpError } from './errors'

function pool() {
  if (!postgresActive()) throw new HttpError(503, 'Notifications require local PostgreSQL')
  return getPostgresPool()
}
export async function listNotifications() {
  const db = pool()
  const { rows } = await db.query(`SELECT m.id, m.name, m.role,
    COALESCE(n.email, '') AS email, COALESCE(n.enabled, false) AS enabled
    FROM members m LEFT JOIN member_notifications n
    ON n.member_id = m.id AND n.member_name = m.name ORDER BY m.name`)
  const history = await db.query(`SELECT h.week_start, h.member_id, m.name, h.status, h.task_count, h.updated_at, h.acknowledged_at, h.ack_expires_at, (h.ack_token_hash IS NOT NULL) AS acknowledgement_enabled
    FROM notification_history h LEFT JOIN members m ON m.id=regexp_replace(h.member_id, '^overdue-resend:', '')
    ORDER BY h.updated_at DESC LIMIT 100`)
  const available = await db.query("SELECT to_regclass('public.task_reminder_cycles') IS NOT NULL AND to_regclass('public.task_reminder_history') IS NOT NULL AS ready")
  let cycles: Record<string, unknown>[] = [], taskHistory: Record<string, unknown>[] = [], counts: Record<string, unknown> | null = null
  if (available.rows[0].ready) {
    const c = await db.query(`SELECT c.generation::text,c.paused,c.manual_requested_at,c.task_id,c.member_id,c.active,c.sequence,c.next_at,t.title,t.status AS task_status,m.name,
      COALESCE(n.enabled AND n.email <> '',false) AS eligible
      FROM task_reminder_cycles c LEFT JOIN tasks t ON t.id=c.task_id
      LEFT JOIN members m ON m.id=c.member_id
      LEFT JOIN member_notifications n ON n.member_id=m.id AND n.member_name=m.name
      ORDER BY c.active DESC,c.next_at LIMIT 500`)
    const h = await db.query(`SELECT h.generation,h.sequence,h.task_id,h.member_id,h.status,h.updated_at,t.title,m.name
      FROM task_reminder_history h LEFT JOIN tasks t ON t.id=h.task_id LEFT JOIN members m ON m.id=h.member_id
      ORDER BY h.updated_at DESC LIMIT 500`)
    const k = await db.query(`SELECT
      (SELECT count(*)::int FROM task_reminder_cycles WHERE active) AS active,
      (SELECT count(*)::int FROM task_reminder_history WHERE sequence=0 AND status='submitted') AS assignments,
      (SELECT count(*)::int FROM task_reminder_history WHERE sequence>0 AND status='submitted') AS reminders,
      (SELECT count(*)::int FROM task_reminder_history WHERE status IN ('sending','uncertain')) AS exceptions`)
    cycles = c.rows; taskHistory = h.rows; counts = k.rows[0]
  }
  return { members: rows, history: history.rows, cycles, taskHistory, counts }
}
export async function saveNotification(id: string, email: string, enabled: boolean) {
  const db = pool()
  const ready=await db.query("SELECT to_regclass('public.staff_profiles') IS NOT NULL AS ready")
  if(enabled&&ready.rows[0].ready&&!(await db.query('SELECT member_id FROM staff_profiles WHERE member_id=$1 AND active',[id])).rowCount)throw new HttpError(409,'Inactive staff cannot receive notifications')
  if (enabled && !email) throw new HttpError(400, 'Email required to enable reminders')
  try {
    const result = await db.query(`INSERT INTO member_notifications (member_id, member_name, email, enabled)
      SELECT id, name, $2, $3 FROM members WHERE id=$1
      ON CONFLICT (member_id) DO UPDATE SET member_name=EXCLUDED.member_name,
      email=EXCLUDED.email, enabled=EXCLUDED.enabled, updated_at=now()`, [id,email,enabled])
    if (!result.rowCount) throw new HttpError(404, 'Member not found')
  } catch (error) {
    if ((error as {code?: string}).code === '23505') throw new HttpError(409, 'Email already assigned')
    throw error
  }
  return listNotifications()
}

export async function acknowledgeNotification(token: string) {
  const hash = createHash('sha256').update(token).digest('hex')
  const result = await pool().query(`UPDATE notification_history
    SET acknowledged_at=COALESCE(acknowledged_at,now())
    WHERE ack_token_hash=$1 AND ack_expires_at>now()
    AND status IN ('sending','submitted','uncertain')
    RETURNING acknowledged_at`, [hash])
  return Boolean(result.rowCount)
}

export async function controlReminder(generation: string, action: 'pause'|'resume'|'send_now') {
  const db = pool()
  const result = await db.query(`WITH changed AS (
    UPDATE task_reminder_cycles c SET
      paused=CASE WHEN $2='pause' THEN true WHEN $2='resume' THEN false ELSE c.paused END,
      next_at=CASE WHEN $2='resume' THEN now()+interval '6 hours' WHEN $2='send_now' THEN now() ELSE c.next_at END,
      manual_requested_at=CASE WHEN $2='send_now' THEN now() ELSE NULL END
    WHERE c.generation=$1::bigint AND c.active
      AND EXISTS (SELECT 1 FROM tasks t WHERE t.id=c.task_id AND t.status IN ('not_started','in_progress','under_review','overdue') AND t.assigned_to::jsonb ? c.member_id)
      AND (($2='pause' AND NOT c.paused) OR ($2='resume' AND c.paused) OR
        ($2='send_now' AND NOT c.paused AND c.sequence>0 AND c.manual_requested_at IS NULL
          AND EXISTS (SELECT 1 FROM member_notifications n JOIN members m ON m.id=n.member_id AND m.name=n.member_name WHERE m.id=c.member_id AND n.enabled AND n.email<>'')
          AND NOT EXISTS (SELECT 1 FROM task_reminder_history h WHERE h.generation=c.generation AND (h.status='sending' OR h.updated_at>now()-interval '15 minutes'))))
    RETURNING generation
  ) INSERT INTO task_reminder_control_history(generation,action)
    SELECT generation,$2 FROM changed RETURNING generation`, [generation,action])
  if (!result.rowCount) throw new HttpError(409,'Reminder action unavailable or already requested')
  return {ok:true}
}
