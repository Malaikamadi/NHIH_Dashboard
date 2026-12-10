import { getPreviewDocument, renderPreviewPage } from './document-preview'
import { filePreview } from './file-preview'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Hono, Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

const prefix = '/account/personal-files'
const id = z.string().uuid()
const maxBytes = 15 * 1024 * 1024
const allowedExtension = /\.(pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g|webp|gif|heic)$/i

function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new HttpError(400, 'Check the file or folder details')
  return result.data
}

let schemaReady: Promise<void> | undefined
function ensureFileSchema() {
  schemaReady ??= (async () => {
    const db = getPostgresPool()
    const result = await db.query(`SELECT to_regclass('personal_folders') IS NOT NULL
      AND to_regclass('personal_files') IS NOT NULL
      AND to_regclass('personal_file_shares') IS NOT NULL AS ready`)
    if (!result.rows[0].ready) {
      const sql = await readFile(resolve('db/personal-files.sql'), 'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-personal-files-schema'));" + sql)
    }
  })().catch(error => {
    schemaReady = undefined
    throw error
  })
  return schemaReady
}

async function actorId(c: Context): Promise<string> {
  const actor = await identity(getCookie(c, 'nhih_session') ?? '')
  await ensureFileSchema()
  return actor.id
}

export function registerPersonalFiles(api: Hono) {
  api.use(prefix + '/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store')
    await next()
  })

  api.get(prefix + '/list', async c => {
    const actor = await actorId(c)
    const db = getPostgresPool()
    const [folders, files, shared] = await Promise.all([
      db.query('SELECT id,name FROM personal_folders WHERE owner_id=$1 ORDER BY name', [actor]),
      db.query(`SELECT id,folder_id,name,uploaded_at,deleted_at,octet_length(content) AS size
        FROM personal_files WHERE owner_id=$1 ORDER BY uploaded_at DESC`, [actor]),
      db.query(`SELECT f.id,f.name,f.uploaded_at,octet_length(f.content) AS size,p.full_name AS owner
        FROM personal_file_shares s JOIN personal_files f ON f.id=s.file_id
        JOIN auth_accounts a ON a.id=f.owner_id JOIN staff_profiles p ON p.member_id=a.member_id
        WHERE s.recipient_id=$1 AND f.deleted_at IS NULL AND a.enabled AND p.active
        ORDER BY f.uploaded_at DESC`, [actor]),
    ])
    return c.json({ folders: folders.rows, files: files.rows, shared: shared.rows })
  })

  api.post(prefix + '/folders', async c => {
    const actor = await actorId(c)
    const { name } = input(z.object({ name: z.string().trim().min(1).max(100) }), await c.req.json().catch(() => null))
    const result = await getPostgresPool().query(`INSERT INTO personal_folders(owner_id,name)
      VALUES($1,$2) ON CONFLICT(owner_id,name) DO NOTHING RETURNING id`, [actor,name])
    if (!result.rowCount) throw new HttpError(409, 'A folder with that name already exists')
    return c.json(result.rows[0], 201)
  })

  api.post(prefix + '/upload', bodyLimit({maxSize: maxBytes + 65536}), async c => {
    const actor = await actorId(c)
    const body = await c.req.parseBody().catch(() => null)
    const file = body?.file
    if (!(file instanceof File) || !file.size || file.size > maxBytes) throw new HttpError(400, 'Choose a file up to 15 MB')
    const name = file.name.replace(/[\x00-\x1f\x7f/\\]/g, '_').trim().slice(0, 255)
    if (!allowedExtension.test(name)) throw new HttpError(400, 'Choose an image, PDF, Office document, CSV or text file')
    const folder = body?.folder ? input(id, body.folder) : null
    const db = getPostgresPool()
    const result = await db.query(`INSERT INTO personal_files(owner_id,folder_id,name,content)
      SELECT $1,$2,$3,$4 WHERE $2::uuid IS NULL OR EXISTS (
        SELECT 1 FROM personal_folders WHERE id=$2 AND owner_id=$1
      ) RETURNING id`, [actor,folder,name,Buffer.from(await file.arrayBuffer())])
    if (!result.rowCount) throw new HttpError(404, 'Folder unavailable')
    return c.json(result.rows[0], 201)
  })

  api.get('/connect/shared-files/:peer',async c => {
    const owner=await actorId(c)
    const peer=input(id,c.req.param('peer'))
    const {rows}=await getPostgresPool().query(`SELECT f.id,f.name
      FROM personal_file_shares s JOIN personal_files f ON f.id=s.file_id
      JOIN auth_accounts a ON a.id=f.owner_id JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE f.deleted_at IS NULL AND a.enabled AND p.active
      AND ((f.owner_id=$1 AND s.recipient_id=$2) OR (f.owner_id=$2 AND s.recipient_id=$1))
      ORDER BY f.uploaded_at DESC LIMIT 40`,[owner,peer])
    return c.json(rows)
  })

  api.get(prefix + '/staff', async c => {
    const actor = await actorId(c)
    const result = await getPostgresPool().query(`SELECT a.id,p.full_name,p.department FROM auth_accounts a
      JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE a.id<>$1 AND a.enabled AND p.active ORDER BY p.full_name`, [actor])
    return c.json(result.rows)
  })

  async function readableFile(c: Context) {
    const actor = await actorId(c)
    const file = input(id, c.req.param('file'))
    const result = await getPostgresPool().query(`SELECT f.name,f.content FROM personal_files f
      JOIN auth_accounts a ON a.id=f.owner_id JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE f.id=$1 AND f.deleted_at IS NULL AND a.enabled AND p.active
      AND (f.owner_id=$2 OR EXISTS (
        SELECT 1 FROM personal_file_shares s WHERE s.file_id=f.id AND s.recipient_id=$2
      ))`, [file,actor])
    const row = result.rows[0]
    if (!row) throw new HttpError(404, 'File unavailable')
    return row as {name:string; content:Buffer}
  }

  api.get(prefix + '/:file/preview', async c => {
    const file = await readableFile(c)
    return c.json(await filePreview(file.name,file.content))
  })

  api.get(prefix + '/:file/preview/page/:page', async c => {
    const file = await readableFile(c)
    const page = input(z.coerce.number().int().positive(), c.req.param('page'))
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    const document = await getPreviewDocument(extension, file.content)
    const image = await renderPreviewPage(document, page, ['xls', 'xlsx'].includes(extension) ? 4400 : 2200)
    return new Response(new Uint8Array(image), { headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'image/png',
      'X-Content-Type-Options': 'nosniff',
    }})
  })

  api.get(prefix + '/:file/download', async c => {
    const row = await readableFile(c)
    const filename = encodeURIComponent(Buffer.from(row.name).toString('utf8')).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))
    return new Response(new Uint8Array(row.content), { headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': "attachment; filename*=UTF-8''" + filename,
      'X-Content-Type-Options': 'nosniff',
    }})
  })

  api.get(prefix + '/:file/shares', async c => {
    const actor = await actorId(c)
    const file = input(id, c.req.param('file'))
    const result = await getPostgresPool().query(`SELECT s.recipient_id AS id,p.full_name
      FROM personal_file_shares s JOIN personal_files f ON f.id=s.file_id
      JOIN auth_accounts a ON a.id=s.recipient_id JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE f.id=$1 AND f.owner_id=$2 AND f.deleted_at IS NULL ORDER BY p.full_name`, [file,actor])
    return c.json(result.rows)
  })

  api.post(prefix + '/:file/share', async c => {
    const actor = await actorId(c)
    const file = input(id, c.req.param('file'))
    const { recipient } = input(z.object({recipient:id}), await c.req.json().catch(() => null))
    const result = await getPostgresPool().query(`WITH target AS (
      SELECT id FROM personal_files WHERE id=$1 AND owner_id=$2 AND deleted_at IS NULL FOR UPDATE
    ), eligible AS (
      SELECT t.id,a.id AS recipient FROM target t CROSS JOIN auth_accounts a
      JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE a.id=$3 AND a.id<>$2 AND a.enabled AND p.active
    ), added AS (
      INSERT INTO personal_file_shares(file_id,recipient_id)
      SELECT id,recipient FROM eligible ON CONFLICT DO NOTHING
    ) SELECT id FROM eligible`, [file,actor,recipient])
    if (!result.rowCount) throw new HttpError(404, 'File or staff account unavailable')
    return c.json({ok:true})
  })

  api.post(prefix + '/:file/revoke', async c => {
    const actor = await actorId(c)
    const file = input(id, c.req.param('file'))
    const { recipient } = input(z.object({recipient:id}), await c.req.json().catch(() => null))
    await getPostgresPool().query(`DELETE FROM personal_file_shares s USING personal_files f
      WHERE f.id=s.file_id AND f.id=$1 AND f.owner_id=$2 AND s.recipient_id=$3`, [file,actor,recipient])
    return c.json({ok:true})
  })

  for (const action of ['trash', 'restore'] as const) {
    api.post(prefix + '/:file/' + action, async c => {
      const actor = await actorId(c)
      const file = input(id, c.req.param('file'))
      const result = await getPostgresPool().query(`UPDATE personal_files
        SET deleted_at=CASE WHEN $3 THEN COALESCE(deleted_at,now()) ELSE NULL END
        WHERE id=$1 AND owner_id=$2 RETURNING id`, [file,actor,action === 'trash'])
      if (!result.rowCount) throw new HttpError(404, 'File unavailable')
      return c.json({ok:true})
    })
  }
}
