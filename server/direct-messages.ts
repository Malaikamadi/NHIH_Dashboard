import { getPostgresPool, postgresActive } from './postgres'
import { HttpError } from './errors'
import { sessionTokenHash } from './auth-crypto'

export async function requireAccount(token: string): Promise<string> {
  if (!postgresActive()) throw new HttpError(503, 'Messaging unavailable')
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(401, 'Login required')
  const result = await getPostgresPool().query(
    `SELECT a.id FROM auth_sessions s JOIN auth_accounts a ON a.id=s.account_id
     JOIN staff_profiles p ON p.member_id=a.member_id
     WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()
     AND a.enabled AND p.active`, [sessionTokenHash(token)])
  if (!result.rows[0]) throw new HttpError(401, 'Login required')
  return result.rows[0].id
}
function peerId(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new HttpError(400,'Invalid colleague')
  return id.toLowerCase()
}
export async function directory(token: string) {
  const self = await requireAccount(token)
  return (await getPostgresPool().query(
    `SELECT a.id,p.full_name,p.job_title,
       (SELECT count(*)::int FROM direct_messages m WHERE m.sender_id=a.id AND m.recipient_id=$1 AND m.read_at IS NULL) AS unread
     , latest.excerpt,latest.created_at AS last_message_at
     FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
     LEFT JOIN LATERAL (
       SELECT left(m.body,100) AS excerpt,m.created_at FROM direct_messages m
       WHERE (m.sender_id=$1 AND m.recipient_id=a.id) OR (m.sender_id=a.id AND m.recipient_id=$1)
       ORDER BY m.id DESC LIMIT 1
     ) latest ON true
     WHERE a.enabled AND p.active AND a.id<>$1 ORDER BY p.full_name,a.id`, [self])).rows
}
export async function overview(token: string) {
  const self = await requireAccount(token)
  const result = await getPostgresPool().query(`
    WITH unread AS (
      SELECT count(*)::int AS count FROM direct_messages WHERE recipient_id=$1 AND read_at IS NULL
    ), recent AS (
      SELECT id, recipient_id AS peer, body, created_at FROM direct_messages WHERE sender_id=$1
      UNION ALL
      SELECT id, sender_id AS peer, body, created_at FROM direct_messages WHERE recipient_id=$1
    ), latest AS (
      SELECT DISTINCT ON (peer) id,peer,body,created_at FROM recent ORDER BY peer,id DESC
    )
    SELECT unread.count AS unread,COALESCE((SELECT json_agg(rows ORDER BY rows.id DESC) FROM (
      SELECT l.id,l.peer,left(l.body,180) AS excerpt,l.created_at,p.full_name
      FROM latest l JOIN auth_accounts a ON a.id=l.peer JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE a.enabled AND p.active ORDER BY l.id DESC LIMIT 4
    ) rows),'[]'::json) AS recent FROM unread
  `,[self])
  return result.rows[0]
}
export async function history(token: string, peer: string, before?: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  if (before !== undefined && !/^[1-9][0-9]{0,17}$/.test(before)) throw new HttpError(400,'Invalid cursor')
  return (await getPostgresPool().query(
    `SELECT id::text,sender_id,recipient_id,body,created_at,read_at FROM direct_messages
     WHERE ((sender_id=$1 AND recipient_id=$2) OR (sender_id=$2 AND recipient_id=$1))
     AND ($3::bigint IS NULL OR id<$3::bigint) ORDER BY direct_messages.id DESC LIMIT 50`,
    [self,peer,before??null])).rows
}
export async function send(token: string, peer: string, body: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  body = body.trim()
  if (peer===self || !body || body.length>4000) throw new HttpError(400,'Invalid message')
  const result = await getPostgresPool().query(
    `INSERT INTO direct_messages(sender_id,recipient_id,body)
     SELECT $1,a.id,$3 FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
     WHERE a.id=$2 AND a.enabled AND p.active
     RETURNING id::text,sender_id,recipient_id,body,created_at,read_at`,[self,peer,body])
  if (!result.rows[0]) throw new HttpError(404,'Colleague unavailable')
  return result.rows[0]
}
export async function markRead(token: string, peer: string, through: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  if (!/^[1-9][0-9]{0,17}$/.test(through)) throw new HttpError(400,'Invalid message cursor')
  await getPostgresPool().query(
    `UPDATE direct_messages SET read_at=now() WHERE recipient_id=$1 AND sender_id=$2 AND id<=$3::bigint AND read_at IS NULL`,[self,peer,through])
}
