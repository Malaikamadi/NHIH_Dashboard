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
    const c = await db.query(`SELECT c.task_id,c.member_id,c.active,c.sequence,c.next_at,t.title,t.status AS task_status,m.name,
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
