import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

let schema: Promise<void> | undefined
function announcementsDb() {
  const db = getPostgresPool()
  schema ??= (async () => {
    const {rows} = await db.query("SELECT to_regclass('staff_announcements') IS NOT NULL AS ready")
    if (!rows[0].ready) {
      const sql = await readFile(resolve('db/staff-announcements.sql'),'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-staff-announcements'));" + sql)
    }
  })().catch(error => { schema = undefined; throw error })
  return schema.then(() => db)
}

export function registerStaffAnnouncements(api: Hono) {
  api.get('/account/announcements', async c => {
    await identity(getCookie(c,'nhih_session') ?? '')
    const db = await announcementsDb()
    const {rows} = await db.query(`SELECT n.id,n.title,n.body,n.published_at,p.full_name AS author
      FROM staff_announcements n JOIN auth_accounts a ON a.id=n.author
      JOIN staff_profiles p ON p.member_id=a.member_id ORDER BY n.id DESC LIMIT 10`)
    return c.json(rows)
  })
  api.post('/account/announcements', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    if (!actor.roles.some((role: string) => ['operations_manager','super_admin'].includes(role))) {
      throw new HttpError(403,'Operations Manager or administrator access required')
    }
    const input = z.object({title:z.string().trim().min(1).max(120),body:z.string().trim().min(1).max(2000)})
      .safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400,'Enter an announcement title and message')
    const db = await announcementsDb()
    const {rows} = await db.query(`INSERT INTO staff_announcements(author,title,body)
      VALUES($1,$2,$3) RETURNING id`,[actor.id,input.data.title,input.data.body])
    return c.json(rows[0],201)
  })
}
