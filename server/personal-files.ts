import { getPreviewDocument, renderPreviewPage } from './document-preview'
import { filePreview } from './file-preview'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { PoolClient } from 'pg'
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
      AND to_regclass('personal_folder_shares') IS NOT NULL AS ready`)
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

const folderName = z.string().trim().min(1).max(100)
const fileName = z.string().trim().min(1).max(255).regex(/^[^\x00-\x1f\x7f/\\]+$/).regex(allowedExtension)
const folderId = id.nullable().optional()
const recipientId = z.union([id, z.literal('everyone')])
const itemTables = {
  file: {table: 'personal_files', parent: 'folder_id', shares: 'personal_file_shares', key: 'file_id'},
  folder: {table: 'personal_folders', parent: 'parent_id', shares: 'personal_folder_shares', key: 'folder_id'},
} as const

// Traverse from live roots so trashing a folder also withdraws access to its contents.
const folderAccess = `WITH RECURSIVE folders AS (
  SELECT f.*, (f.shared_with_everyone OR EXISTS (
    SELECT 1 FROM personal_folder_shares s WHERE s.folder_id=f.id AND s.recipient_id=$1
  )) AS shared
  FROM personal_folders f WHERE f.parent_id IS NULL AND f.deleted_at IS NULL
  UNION ALL
  SELECT f.*, (parent.shared OR f.shared_with_everyone OR EXISTS (
    SELECT 1 FROM personal_folder_shares s WHERE s.folder_id=f.id AND s.recipient_id=$1
  ))
  FROM personal_folders f JOIN folders parent ON parent.id=f.parent_id
  WHERE f.deleted_at IS NULL
)`
const enabledOwner = `JOIN auth_accounts a ON a.id=f.owner_id JOIN staff_profiles p ON p.member_id=a.member_id`
const activeScope = `(f.group_id IS NOT NULL OR (a.enabled AND p.active))`
const manages = `((f.group_id IS NULL AND f.owner_id=$1) OR EXISTS (
  SELECT 1 FROM auth_group_members m WHERE m.group_id=f.group_id AND m.account_id=$1
))`
const sharedFile = `(parent.shared OR f.shared_with_everyone OR EXISTS (
  SELECT 1 FROM personal_file_shares s WHERE s.file_id=f.id AND s.recipient_id=$1
))`

async function teamMember(db: Pick<PoolClient, 'query'>, actor: string, group: string | null) {
  if (!group) return
  const member = await db.query('SELECT 1 FROM auth_group_members WHERE group_id=$1 AND account_id=$2', [group, actor])
  if (!member.rowCount) throw new HttpError(403, 'Team membership required')
}

async function mutate<T>(actor: string, group: string | null, action: (db: PoolClient) => Promise<T>) {
  const db = await getPostgresPool().connect()
  try {
    await db.query('BEGIN')
    // Serialize moves, trash and writes into the same workspace, including across team members.
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['workspace-files:' + (group ?? actor)])
    await teamMember(db, actor, group)
    const result = await action(db)
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    if ((error as {code?: string}).code === '23505') throw new HttpError(409, 'A folder with that name already exists here')
    throw error
  } finally {
    db.release()
  }
}

function inScope(alias: string) {
  return `${alias}.group_id IS NOT DISTINCT FROM $2::uuid AND ($2 IS NOT NULL OR ${alias}.owner_id=$1)`
}

async function checkFolder(db: PoolClient, actor: string, group: string | null, folder: string | null, moving?: string) {
  if (!folder) return
  const result = await db.query(`WITH RECURSIVE parents AS (
    SELECT f.* FROM personal_folders f WHERE f.id=$3 AND ${inScope('f')}
    UNION ALL SELECT f.* FROM personal_folders f JOIN parents p ON p.parent_id=f.id
  ) SELECT id,deleted_at FROM parents`, [actor,group,folder])
  if (!result.rowCount || result.rows.some(row => row.deleted_at)) throw new HttpError(404, 'Folder unavailable')
  if (result.rows.some(row => row.id === moving)) throw new HttpError(400, 'Choose a destination outside this folder')
}

async function sharedItems(actor: string) {
  const db = getPostgresPool()
  const [folders, files] = await Promise.all([
    db.query(folderAccess + ` SELECT f.id,f.name,parent.id AS parent_id,p.full_name AS owner
      FROM folders f ${enabledOwner} LEFT JOIN folders parent ON parent.id=f.parent_id AND parent.shared
      WHERE f.shared AND ${activeScope} AND NOT ${manages}`, [actor]),
    db.query(folderAccess + ` SELECT f.id,f.name,f.uploaded_at,octet_length(f.content) AS size,
      CASE WHEN parent.shared THEN parent.id END AS folder_id,p.full_name AS owner
      FROM personal_files f ${enabledOwner} LEFT JOIN folders parent ON parent.id=f.folder_id
      WHERE f.deleted_at IS NULL AND (f.folder_id IS NULL OR parent.id IS NOT NULL)
      AND ${sharedFile} AND ${activeScope} AND NOT ${manages}`, [actor]),
  ])
  return {folders: folders.rows, files: files.rows}
}

export function registerPersonalFiles(api: Hono) {
  api.use(prefix + '/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store')
    await next()
  })

  api.get(prefix + '/list', async c => {
    const actor = await actorId(c)
    const group = input(folderId, c.req.query('group')) ?? null
    const db = getPostgresPool()
    await teamMember(db, actor, group)
    const [folders, files, shared] = await Promise.all([
      db.query(`SELECT id,name,parent_id,deleted_at FROM personal_folders f WHERE ${inScope('f')} ORDER BY name`, [actor,group]),
      db.query(`SELECT id,folder_id,name,uploaded_at,deleted_at,octet_length(content) AS size
        FROM personal_files f WHERE ${inScope('f')} ORDER BY uploaded_at DESC`, [actor,group]),
      group ? null : sharedItems(actor),
    ])
    return c.json({ folders: folders.rows, files: files.rows, shared: shared?.files ?? [], sharedFolders: shared?.folders ?? [] })
  })

  api.post(prefix + '/folders', async c => {
    const actor = await actorId(c)
    const { name, group = null, folder = null } = input(z.object({name: folderName, group: folderId, folder: folderId}), await c.req.json().catch(() => null))
    const result = await mutate(actor, group, async db => {
      await checkFolder(db, actor, group, folder)
      return db.query('INSERT INTO personal_folders(owner_id,group_id,parent_id,name) VALUES($1,$2,$3,$4) RETURNING id',
        [actor,group,folder,name])
    })
    return c.json(result.rows[0], 201)
  })

  api.post(prefix + '/upload', bodyLimit({maxSize: maxBytes + 65536}), async c => {
    const actor = await actorId(c)
    const body = await c.req.parseBody().catch(() => null)
    const file = body?.file
    if (!(file instanceof File) || !file.size || file.size > maxBytes) throw new HttpError(400, 'Choose a file up to 15 MB')
    const name = file.name.replace(/[\x00-\x1f\x7f/\\]/g, '_').trim().slice(0, 255)
    if (!allowedExtension.test(name)) throw new HttpError(400, 'Choose an image, PDF, Office document, CSV or text file')
    const folder = input(folderId, body?.folder) ?? null
    const group = input(folderId, body?.group) ?? null
    const bytes = Buffer.from(await file.arrayBuffer())
    const result = await mutate(actor, group, async db => {
      await checkFolder(db, actor, group, folder)
      return db.query('INSERT INTO personal_files(owner_id,group_id,folder_id,name,content) VALUES($1,$2,$3,$4,$5) RETURNING id',
        [actor,group,folder,name,bytes])
    })
    return c.json(result.rows[0], 201)
  })

  api.get('/connect/shared-files/:peer',async c => {
    const owner=await actorId(c)
    const peer=input(id,c.req.param('peer'))
    const {rows}=await getPostgresPool().query(folderAccess + ` SELECT f.id,f.name
      FROM personal_file_shares s JOIN personal_files f ON f.id=s.file_id
      ${enabledOwner} LEFT JOIN folders parent ON parent.id=f.folder_id
      WHERE f.deleted_at IS NULL AND (f.folder_id IS NULL OR parent.id IS NOT NULL) AND a.enabled AND p.active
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
    const result = await getPostgresPool().query(folderAccess + ` SELECT f.name,f.content FROM personal_files f
      ${enabledOwner} LEFT JOIN folders parent ON parent.id=f.folder_id
      WHERE f.id=$2 AND f.deleted_at IS NULL AND (f.folder_id IS NULL OR parent.id IS NOT NULL)
      AND (${manages} OR (${sharedFile} AND ${activeScope}))`, [actor,file])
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

  for (const [kind, {table,parent,shares,key}] of Object.entries(itemTables)) {
    const route = prefix + (kind === 'file' ? '/:item' : '/folders/:item')
    api.get(route + '/shares', async c => {
      const actor = await actorId(c)
      const item = input(id, c.req.param('item'))
      const db = getPostgresPool()
      const result = await db.query(`SELECT f.shared_with_everyone AS everyone,
        COALESCE((SELECT json_agg(json_build_object('id',s.recipient_id,'full_name',p.full_name) ORDER BY p.full_name)
          FROM ${shares} s JOIN auth_accounts a ON a.id=s.recipient_id
          JOIN staff_profiles p ON p.member_id=a.member_id WHERE s.${key}=f.id),'[]') AS people
        FROM ${table} f WHERE f.id=$2 AND f.deleted_at IS NULL AND ${manages}`, [actor,item])
      if (!result.rowCount) throw new HttpError(404, 'Item unavailable')
      return c.json(result.rows[0])
    })

    for (const action of ['share','revoke','rename','move','copy','trash','restore'] as const) {
      if (action === 'copy' && kind === 'folder') continue
      api.post(route + '/' + action, async c => {
        const actor = await actorId(c)
        const item = input(id,c.req.param('item'))
        const body = await c.req.json().catch(() => null)
        const {group = null} = input(z.object({group:folderId}),body)
        await mutate(actor, group, async db => {
          const target = await db.query(`SELECT ${parent} AS folder,deleted_at FROM ${table} f
            WHERE f.id=$3 AND ${inScope('f')}`,[actor,group,item])
          const row = target.rows[0]
          if (!row || (row.deleted_at && !['restore','trash'].includes(action))) throw new HttpError(404,'Item unavailable')
          if (action !== 'trash') await checkFolder(db, actor, group, row.folder)
          switch (action) {
            case 'trash':
            case 'restore':
              await db.query(`UPDATE ${table} SET deleted_at=CASE WHEN $2 THEN COALESCE(deleted_at,now()) END WHERE id=$1`,[item,action==='trash'])
              break
            case 'move':
            case 'copy': {
              const {folder = null} = input(z.object({folder:folderId}),body)
              await checkFolder(db, actor, group, folder, kind === 'folder' ? item : undefined)
              if (action === 'move') await db.query(`UPDATE ${table} SET ${parent}=$2 WHERE id=$1`,[item,folder])
              else {
                const {name} = input(z.object({name:fileName}),body)
                await db.query(`INSERT INTO personal_files(owner_id,group_id,folder_id,name,content)
                  SELECT $2,$3,$4,$5,content FROM personal_files WHERE id=$1`,[item,actor,group,folder,name])
              }
              break
            }
            case 'rename': {
              const {name} = input(z.object({name:kind==='file' ? fileName : folderName}),body)
              await db.query(`UPDATE ${table} SET name=$2 WHERE id=$1`,[item,name])
              break
            }
            case 'share':
            case 'revoke': {
              const {recipient} = input(z.object({recipient:recipientId}),body)
              if (recipient === 'everyone') {
                await db.query(`UPDATE ${table} SET shared_with_everyone=$2 WHERE id=$1`,[item,action==='share'])
              } else if (action === 'revoke') {
                await db.query(`DELETE FROM ${shares} WHERE ${key}=$1 AND recipient_id=$2`,[item,recipient])
              } else {
                const eligible = await db.query(`SELECT 1 FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
                  WHERE a.id=$1 AND a.enabled AND p.active`,[recipient])
                if (!eligible.rowCount || recipient === actor) throw new HttpError(404,'Staff account unavailable')
                await db.query(`INSERT INTO ${shares}(${key},recipient_id) VALUES($1,$2) ON CONFLICT DO NOTHING`,[item,recipient])
              }
              break
            }
          }
        })
        return c.json({ok:true})
      })
    }
  }
}
