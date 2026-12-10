import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getPostgresPool, postgresActive } from './postgres'
import { HttpError } from './errors'
import { sessionTokenHash } from './auth-crypto'

let messageSchema: Promise<void> | undefined
function ensureMessageActions() {
  const db=getPostgresPool()
  messageSchema ??= (async()=>{
    const {rows}=await db.query("SELECT to_regclass('direct_message_reactions') IS NOT NULL AS ready")
    if(!rows[0].ready)await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-message-actions'));" +
      await readFile(resolve('db/direct-message-actions.sql'),'utf8'))
    const uploads = await db.query("SELECT to_regclass('direct_message_uploads') IS NOT NULL AS ready")
    if (!uploads.rows[0].ready) await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-message-attachments'));" +
      await readFile(resolve('db/direct-message-attachments.sql'),'utf8'))
  })().catch(error=>{messageSchema=undefined;throw error})
  return messageSchema
}

export async function requireAccount(token: string): Promise<string> {
  if (!postgresActive()) throw new HttpError(503, 'Messaging unavailable')
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(401, 'Login required')
  const result = await getPostgresPool().query(
    `SELECT a.id FROM auth_sessions s JOIN auth_accounts a ON a.id=s.account_id
     JOIN staff_profiles p ON p.member_id=a.member_id
     WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()
     AND a.enabled AND p.active`, [sessionTokenHash(token)])
  if (!result.rows[0]) throw new HttpError(401, 'Login required')
  await ensureMessageActions()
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
       (SELECT count(*)::int FROM direct_messages m WHERE m.sender_id=a.id AND m.recipient_id=$1 AND m.read_at IS NULL AND NOT m.deleted_by_recipient) AS unread
     , latest.excerpt,latest.created_at AS last_message_at
     FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
     LEFT JOIN LATERAL (
       SELECT left(COALESCE(NULLIF(m.body,''),'Attachment'),100) AS excerpt,m.created_at FROM direct_messages m
       WHERE (m.sender_id=$1 AND m.recipient_id=a.id AND NOT m.deleted_by_sender) OR (m.sender_id=a.id AND m.recipient_id=$1 AND NOT m.deleted_by_recipient)
       ORDER BY m.id DESC LIMIT 1
     ) latest ON true
     WHERE a.enabled AND p.active AND a.id<>$1 ORDER BY p.full_name,a.id`, [self])).rows
}
export async function overview(token: string) {
  const self = await requireAccount(token)
  const result = await getPostgresPool().query(`
    WITH unread AS (
      SELECT count(*)::int AS count FROM direct_messages WHERE recipient_id=$1 AND read_at IS NULL AND NOT deleted_by_recipient
    ), recent AS (
      SELECT id, recipient_id AS peer, body, created_at FROM direct_messages WHERE sender_id=$1 AND NOT deleted_by_sender
      UNION ALL
      SELECT id, sender_id AS peer, body, created_at FROM direct_messages WHERE recipient_id=$1 AND NOT deleted_by_recipient
    ), latest AS (
      SELECT DISTINCT ON (peer) id,peer,body,created_at FROM recent ORDER BY peer,id DESC
    )
    SELECT unread.count AS unread,COALESCE((SELECT json_agg(rows ORDER BY rows.id DESC) FROM (
      SELECT l.id,l.peer,left(COALESCE(NULLIF(l.body,''),'Attachment'),180) AS excerpt,l.created_at,p.full_name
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
    `SELECT m.id::text,m.sender_id,m.recipient_id,m.body,m.created_at,m.read_at,m.forwarded,
     COALESCE((SELECT json_agg(json_build_object('id',f.id,'name',f.name,'size',octet_length(f.content)) ORDER BY items.position)
       FROM unnest(m.attachment_ids) WITH ORDINALITY items(id,position)
       JOIN direct_message_uploads f ON f.id=items.id),'[]'::json) AS attachments,
     CASE WHEN (q.sender_id=$1 AND NOT q.deleted_by_sender) OR (q.recipient_id=$1 AND NOT q.deleted_by_recipient)
       THEN left(COALESCE(NULLIF(q.body,''),'Attachment'),200) END AS reply_excerpt,
     COALESCE((SELECT json_agg(json_build_object('account',r.account_id,'emoji',r.emoji) ORDER BY r.account_id)
       FROM direct_message_reactions r WHERE r.message_id=m.id),'[]'::json) AS reactions
     FROM direct_messages m LEFT JOIN direct_messages q ON q.id=m.reply_to
     WHERE ((m.sender_id=$1 AND m.recipient_id=$2 AND NOT m.deleted_by_sender)
         OR (m.sender_id=$2 AND m.recipient_id=$1 AND NOT m.deleted_by_recipient))
     AND ($3::bigint IS NULL OR m.id<$3::bigint) ORDER BY m.id DESC LIMIT 50`,
    [self,peer,before??null])).rows
}
type Attachment = {name: string; content: Buffer}
export const maxAttachmentBytes = 15 * 1024 * 1024
export const maxAttachmentCount = 5
const attachmentExtension = /\.(pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g|webp|gif|heic|heif|mp4|mov|webm|mp3|m4a|ogg|wav)$/i

export async function readAttachments(files: FormDataEntryValue[]) {
  if (!files.length || files.length > maxAttachmentCount ||
      files.some(file => !(file instanceof File) || !file.size)) {
    throw new HttpError(400, 'Choose up to five non-empty files')
  }
  const uploads = files as File[]
  if (uploads.reduce((size,file) => size + file.size,0) > maxAttachmentBytes) {
    throw new HttpError(413, 'Attachments can total up to 15 MB per message')
  }
  return Promise.all(uploads.map(async file => {
    const name = file.name.replace(/[\x00-\x1f\x7f/\\]/g,'_').trim().slice(0,255)
    if (!attachmentExtension.test(name)) throw new HttpError(400,'Choose a supported photo, video, audio or document')
    return {name,content:Buffer.from(await file.arrayBuffer())}
  }))
}

export async function send(token: string, peer: string, body: string, replyTo?: string, attachments: Attachment[] = []) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  body = body.trim()
  if (peer===self || (!body && !attachments.length) || body.length>4000) throw new HttpError(400,'Invalid message')
  const result = await getPostgresPool().query(
    `WITH message AS (
     INSERT INTO direct_messages(sender_id,recipient_id,body,reply_to,attachment_ids)
     SELECT $1,a.id,$3,$4,$5 FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
     WHERE a.id=$2 AND a.enabled AND p.active
     AND ($4::bigint IS NULL OR EXISTS(
       SELECT 1 FROM direct_messages m WHERE m.id=$4 AND
       ((m.sender_id=$1 AND m.recipient_id=$2 AND NOT m.deleted_by_sender) OR
        (m.recipient_id=$1 AND m.sender_id=$2 AND NOT m.deleted_by_recipient))))
     RETURNING id::text,sender_id,recipient_id,body,created_at,read_at
    ), uploads AS (
      INSERT INTO direct_message_uploads(id,name,content)
      SELECT files.* FROM unnest($5::uuid[],$6::text[],$7::bytea[]) files
      WHERE EXISTS (SELECT 1 FROM message)
    ) SELECT * FROM message`,[self,peer,body,replyTo??null,
      attachments.map(() => randomUUID()),attachments.map(file => file.name),attachments.map(file => file.content)])
  if (!result.rows[0]) throw new HttpError(404,replyTo?'Colleague or message unavailable':'Colleague unavailable')
  return result.rows[0]
}
export async function markRead(token: string, peer: string, through: string) {
  const self = await requireAccount(token)
  peer = peerId(peer)
  if (!/^[1-9][0-9]{0,17}$/.test(through)) throw new HttpError(400,'Invalid message cursor')
  await getPostgresPool().query(
    `UPDATE direct_messages SET read_at=now() WHERE recipient_id=$1 AND sender_id=$2 AND id<=$3::bigint AND read_at IS NULL`,[self,peer,through])
}

export async function deleteForSelf(token:string,ids:string[]) {
  const self=await requireAccount(token)
  await getPostgresPool().query(`UPDATE direct_messages SET
    deleted_by_sender=deleted_by_sender OR sender_id=$1,
    deleted_by_recipient=deleted_by_recipient OR recipient_id=$1
    WHERE id=ANY($2::bigint[]) AND (sender_id=$1 OR recipient_id=$1)`,[self,ids])
}

export async function forward(token:string,peer:string,ids:string[]) {
  const self=await requireAccount(token)
  peer=peerId(peer)
  if(peer===self)throw new HttpError(400,'Choose a colleague')
  const unique=[...new Set(ids)]
  const result=await getPostgresPool().query(`WITH selected AS (
    SELECT id,body,attachment_ids FROM direct_messages WHERE id=ANY($3::bigint[])
      AND ((sender_id=$1 AND NOT deleted_by_sender) OR (recipient_id=$1 AND NOT deleted_by_recipient))
  )
  INSERT INTO direct_messages(sender_id,recipient_id,body,forwarded,attachment_ids)
    SELECT $1,a.id,s.body,true,s.attachment_ids FROM selected s CROSS JOIN auth_accounts a
    JOIN staff_profiles p ON p.member_id=a.member_id WHERE a.id=$2 AND a.enabled AND p.active
      AND (SELECT count(*) FROM selected)=$4 ORDER BY s.id RETURNING id`,[self,peer,unique,unique.length])
  if(result.rowCount!==unique.length)throw new HttpError(404,'One or more messages or the recipient are unavailable')
}

export async function react(token:string,id:string,emoji:string|null) {
  const self=await requireAccount(token)
  const db=getPostgresPool()
  const eligible=`SELECT id FROM direct_messages WHERE id=$1 AND
    ((sender_id=$2 AND NOT deleted_by_sender) OR (recipient_id=$2 AND NOT deleted_by_recipient))`
  if(emoji===null){
    await db.query(`DELETE FROM direct_message_reactions WHERE account_id=$2 AND message_id IN (${eligible})`,[id,self])
    return
  }
  const result=await db.query(`INSERT INTO direct_message_reactions(message_id,account_id,emoji)
    SELECT id,$2,$3 FROM (${eligible}) visible ON CONFLICT(message_id,account_id) DO UPDATE SET emoji=excluded.emoji`,[id,self,emoji])
  if(!result.rowCount)throw new HttpError(404,'Message unavailable')
}

export async function downloadAttachment(token: string, message: string, upload: string) {
  const self = await requireAccount(token)
  const {rows:[file]} = await getPostgresPool().query(`SELECT f.name,f.content FROM direct_messages m
    JOIN direct_message_uploads f ON f.id=ANY(m.attachment_ids)
    WHERE m.id=$2 AND f.id=$3 AND
    ((m.sender_id=$1 AND NOT m.deleted_by_sender) OR (m.recipient_id=$1 AND NOT m.deleted_by_recipient))`,
    [self,message,upload])
  if (!file) throw new HttpError(404,'Attachment unavailable')
  return file as Attachment
}

export async function conversationAttachments(token: string, peer: string) {
  const self = await requireAccount(token)
  const {rows} = await getPostgresPool().query(`SELECT m.id::text AS message_id,f.id,f.name,octet_length(f.content) AS size
    FROM direct_messages m JOIN direct_message_uploads f ON f.id=ANY(m.attachment_ids)
    WHERE (m.sender_id=$1 AND m.recipient_id=$2 AND NOT m.deleted_by_sender)
       OR (m.recipient_id=$1 AND m.sender_id=$2 AND NOT m.deleted_by_recipient)
    ORDER BY m.id DESC,f.name LIMIT 50`, [self,peerId(peer)])
  return rows
}

export function attachmentMediaType(file: Attachment) {
  const {name,content} = file
  const extension = name.split('.').pop()?.toLowerCase()
  const text = (start: number,end: number) => content.toString('ascii',start,end)
  if (extension==='png' && content.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png'
  if (['jpg','jpeg'].includes(extension??'') && content[0]===255 && content[1]===216 && content[2]===255) return 'image/jpeg'
  if (extension==='gif' && ['GIF87a','GIF89a'].includes(text(0,6))) return 'image/gif'
  if (extension==='webp' && text(0,4)==='RIFF' && text(8,12)==='WEBP') return 'image/webp'
  if (extension==='wav' && text(0,4)==='RIFF' && text(8,12)==='WAVE') return 'audio/wav'
  if (extension==='ogg' && text(0,4)==='OggS') return 'audio/ogg'
  if (extension==='mp3' && (text(0,3)==='ID3' || (content[0]===255 && (content[1]&224)===224))) return 'audio/mpeg'
  if (extension==='webm' && content.subarray(0,4).equals(Buffer.from([26,69,223,163]))) {
    return name.startsWith('Voice note-')?'audio/webm':'video/webm'
  }
  if (text(4,8)==='ftyp') {
    if (['heic','heif'].includes(extension??'') && ['heic','heix','hevc','hevx','mif1','msf1'].includes(text(8,12))) {
      return extension==='heic'?'image/heic':'image/heif'
    }
    if (extension==='m4a') return 'audio/mp4'
    if (extension==='mp4') return 'video/mp4'
    if (extension==='mov') return 'video/quicktime'
  }
  return null
}
