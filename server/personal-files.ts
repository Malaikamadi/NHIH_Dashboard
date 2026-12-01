import type { Hono, Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

const root = '/account/files'
const id = z.string().uuid()
const owner = async (c: Context) => (await identity(getCookie(c, 'nhih_session') ?? '')).id
const maxFile = 10 * 1024 * 1024

export function registerPersonalFiles(api: Hono) {
  api.get(root, async c => {
    const account = await owner(c)
    const db = getPostgresPool()
    const [folders, files] = await Promise.all([
      db.query('SELECT id,name FROM personal_folders WHERE owner=$1 ORDER BY lower(name)', [account]),
      db.query(`
        SELECT id,folder,name,uploaded_at,octet_length(bytes) AS size
        FROM personal_files WHERE owner=$1 ORDER BY uploaded_at DESC
      `, [account]),
    ])
    return c.json({ folders: folders.rows, files: files.rows })
  })

  api.post(root + '/folders', async c => {
    const account = await owner(c)
    const input = z.object({ name: z.string().trim().min(1).max(120) }).strict()
      .safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Enter a folder name')
    const { rows } = await getPostgresPool().query(`
      INSERT INTO personal_folders(owner,name) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id
    `, [account, input.data.name])
    if (!rows.length) throw new HttpError(409, 'A folder with that name already exists')
    return c.json(rows[0], 201)
  })

  api.post(root + '/:folder', bodyLimit({
    maxSize: maxFile + 65536,
    onError: c => c.json({ error: 'Files must be 10 MB or smaller' }, 413),
  }), async c => {
    const account = await owner(c)
    const folder = id.safeParse(c.req.param('folder'))
    if (!folder.success) throw new HttpError(404, 'Folder unavailable')
    const body = await c.req.parseBody().catch(() => null)
    const file = body?.file
    if (!(file instanceof File) || !file.size || file.size > maxFile) {
      throw new HttpError(400, 'Choose a file up to 10 MB')
    }
    const name = file.name.replace(/[\\/]/g, '_').trim()
    if (name.length > 200 || /[\x00-\x1f\x7f]/.test(name) || !/\.(pdf|docx?|xlsx?)$/i.test(name)) {
      throw new HttpError(400, 'Choose a PDF, Word or Excel file with a valid filename')
    }
    const { rows } = await getPostgresPool().query(`
      INSERT INTO personal_files(owner,folder,name,bytes)
      SELECT owner,id,$3,$4 FROM personal_folders WHERE owner=$1 AND id=$2 RETURNING id
    `, [account, folder.data, name, Buffer.from(await file.arrayBuffer())])
    if (!rows.length) throw new HttpError(404, 'Folder unavailable')
    return c.json(rows[0], 201)
  })

  api.get(root + '/download/:file', async c => {
    const account = await owner(c)
    const file = id.safeParse(c.req.param('file'))
    if (!file.success) throw new HttpError(404, 'File unavailable')
    const { rows } = await getPostgresPool().query(
      'SELECT name,bytes FROM personal_files WHERE owner=$1 AND id=$2', [account, file.data],
    )
    if (!rows.length) throw new HttpError(404, 'File unavailable')
    const item = rows[0]
    const name = encodeURIComponent(item.name).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16))
    return new Response(new Uint8Array(item.bytes), { headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': "attachment; filename*=UTF-8''" + name,
      'X-Content-Type-Options': 'nosniff',
    } })
  })
}
