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
       (SELECT count(*)::int FROM direct_messages m WHERE m.sender_id=a.id AND m.recipient_id=$1 AND m.read_at IS NULL AND NOT m.recipient_hidden AND m.deleted_at IS NULL) AS unread
     FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
     WHERE a.enabled AND p.active AND a.id<>$1 ORDER BY p.full_name,a.id`, [self])).rows
}
export async function history(token: string, peer: string, before?: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  if (before !== undefined && !/^[1-9][0-9]{0,17}$/.test(before)) throw new HttpError(400,'Invalid cursor')
  return (await getPostgresPool().query(
    `SELECT id::text,sender_id,recipient_id,CASE WHEN deleted_at IS NULL THEN body ELSE 'This message was deleted' END AS body,created_at,read_at,reply_to::text,deleted_at FROM direct_messages
     WHERE ((sender_id=$1 AND recipient_id=$2) OR (sender_id=$2 AND recipient_id=$1))
     AND NOT (CASE WHEN sender_id=$1 THEN sender_hidden ELSE recipient_hidden END) AND ($3::bigint IS NULL OR id<$3::bigint) ORDER BY direct_messages.id DESC LIMIT 50`,
    [self,peer,before??null])).rows
}
export async function send(token: string, peer: string, body: string, replyTo?: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  body = body.trim()
  if (peer===self || !body || body.length>4000) throw new HttpError(400,'Invalid message')
  if (replyTo !== undefined && !/^[1-9][0-9]{0,17}$/.test(replyTo)) throw new HttpError(400,'Invalid reply')
  const result = await getPostgresPool().query(
    `INSERT INTO direct_messages(sender_id,recipient_id,body,reply_to)
     SELECT $1,a.id,$3,$4::bigint FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
     WHERE a.id=$2 AND a.enabled AND p.active AND ($4::bigint IS NULL OR EXISTS (SELECT 1 FROM direct_messages m WHERE m.id=$4 AND ((m.sender_id=$1 AND m.recipient_id=$2) OR (m.sender_id=$2 AND m.recipient_id=$1)) AND m.deleted_at IS NULL AND NOT (CASE WHEN m.sender_id=$1 THEN m.sender_hidden ELSE m.recipient_hidden END)))
     RETURNING id::text,sender_id,recipient_id,body,created_at,read_at`,[self,peer,body,replyTo??null])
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

export async function deleteMessage(token: string, peer: string, id: string, everyone: boolean) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  if (!/^[1-9][0-9]{0,17}$/.test(id)) throw new HttpError(400,'Invalid message')
  const result = await getPostgresPool().query(everyone ?
    `UPDATE direct_messages SET deleted_at=COALESCE(deleted_at,now()) WHERE id=$3 AND sender_id=$1 AND recipient_id=$2 AND NOT sender_hidden` :
    `UPDATE direct_messages SET sender_hidden=sender_hidden OR sender_id=$1,recipient_hidden=recipient_hidden OR recipient_id=$1 WHERE id=$3 AND ((sender_id=$1 AND recipient_id=$2) OR (sender_id=$2 AND recipient_id=$1))`,[self,peer,id])
  if (!result.rowCount) throw new HttpError(404,'Message unavailable')
}
export async function clearChat(token: string, peer: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  await getPostgresPool().query(`UPDATE direct_messages SET sender_hidden=sender_hidden OR sender_id=$1,recipient_hidden=recipient_hidden OR recipient_id=$1 WHERE (sender_id=$1 AND recipient_id=$2) OR (sender_id=$2 AND recipient_id=$1)`,[self,peer])
}
