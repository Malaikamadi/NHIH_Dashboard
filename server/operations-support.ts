import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Context, Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

const prefix = '/account/operations-support'
const id = z.string().uuid()
const shortText = z.string().trim().min(1).max(140)
const detail = z.string().trim().min(1).max(3000)
const states = z.enum(['Open','In progress','Resolved'])
const staffSql = `SELECT a.id,p.full_name,p.department FROM auth_accounts a
  JOIN staff_profiles p ON p.member_id=a.member_id WHERE a.enabled AND p.active`
let ready: Promise<void> | undefined
type Access = {actor:string; manager:boolean; enabled:boolean; support:boolean}

function check<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new HttpError(400,'Check the support form and try again')
  return parsed.data
}

async function useSupport<T>(c: Context, operation: (db:PoolClient, access:Access) => Promise<T>, settings = false) {
  const actor = await identity(getCookie(c,'nhih_session') ?? '')
  const manager = actor.roles.includes('operations_manager')
  const pool = getPostgresPool()
  ready ??= (async () => {
    const result = await pool.query("SELECT to_regclass('operations_ticket_events') IS NOT NULL AS ready")
    if (!result.rows[0].ready) {
      const sql = await readFile(resolve('db/operations-support.sql'),'utf8')
      await pool.query("SELECT pg_advisory_xact_lock(hashtext('nhih-operations-support-schema'));" + sql)
    }
  })().catch(error => { ready = undefined; throw error })
  await ready
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    const {rows:[config]} = await db.query(`SELECT enabled,
      EXISTS (SELECT 1 FROM operations_support_technicians WHERE account_id=$1) AS technician
      FROM operations_support_settings WHERE singleton ${settings ? 'FOR UPDATE' : 'FOR SHARE'}`,[actor.id])
    const result = await operation(db,{actor:actor.id,manager,enabled:config.enabled,support:manager || config.technician})
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally { db.release() }
}

function requireEnabled(access: Access) {
  if (!access.enabled) throw new HttpError(404,'ICT Help Desk is disabled')
}
function requireManager(access: Access) {
  if (!access.manager) throw new HttpError(403,'Operations Manager access required')
}
function requireSupport(access: Access) {
  requireEnabled(access)
  if (!access.support) throw new HttpError(403,'ICT Support access required')
}

export function registerOperationsSupport(api: Hono) {
  api.use(prefix + '/*', async (c,next) => { c.header('Cache-Control','private, no-store'); await next() })

  api.get(prefix + '/access', c => useSupport(c, async (db,access) => {
    const technicians = access.manager ? (await db.query(staffSql + `
      AND EXISTS(SELECT 1 FROM operations_support_technicians t WHERE t.account_id=a.id) ORDER BY p.full_name`)).rows : []
    const staff = access.manager ? (await db.query(staffSql + ' ORDER BY p.full_name')).rows : []
    return c.json({enabled:access.enabled,manager:access.manager,support:access.support,technicians,staff})
  }))

  api.post(prefix + '/settings', c => useSupport(c, async (db,access) => {
    requireManager(access)
    const {enabled} = check(z.object({enabled:z.boolean()}),await c.req.json().catch(() => null))
    await db.query('UPDATE operations_support_settings SET enabled=$1,updated_by=$2,updated_at=now() WHERE singleton',[enabled,access.actor])
    return c.json({enabled})
  },true))

  api.post(prefix + '/technicians', c => useSupport(c, async (db,access) => {
    requireManager(access)
    const {account,grant} = check(z.object({account:id,grant:z.boolean()}),await c.req.json().catch(() => null))
    if (grant) {
      const exists = await db.query(staffSql + ' AND a.id=$1',[account])
      if (!exists.rowCount) throw new HttpError(404,'Staff account unavailable')
      await db.query('INSERT INTO operations_support_technicians VALUES($1) ON CONFLICT DO NOTHING',[account])
    } else {
      await db.query('DELETE FROM operations_support_technicians WHERE account_id=$1',[account])
    }
    return c.json({ok:true})
  },true))

  api.get(prefix + '/workspace', c => useSupport(c, async (db,access) => {
    requireEnabled(access)
    const [equipment,tickets,technicians,staff] = await Promise.all([
      db.query(`SELECT e.id,e.asset_tag,e.label,e.kind,e.location,e.holder,p.full_name AS holder_name
        FROM operations_equipment e LEFT JOIN auth_accounts a ON a.id=e.holder
        LEFT JOIN staff_profiles p ON p.member_id=a.member_id
        WHERE $2::boolean OR e.holder=$1 ORDER BY e.asset_tag`,[access.actor,access.support]),
      db.query(`SELECT t.id,t.ticket_number,t.title,t.description,t.priority,t.status,t.opened_at,
        t.equipment,t.technician,e.asset_tag,p.full_name AS reporter_name,tech.full_name AS technician_name,
        COALESCE((SELECT json_agg(history ORDER BY history.id DESC) FROM (
          SELECT v.id,v.note,v.status,v.created_at,author.full_name,assigned.full_name AS technician_name
          FROM operations_ticket_events v JOIN auth_accounts aa ON aa.id=v.author
          JOIN staff_profiles author ON author.member_id=aa.member_id
          LEFT JOIN auth_accounts ta ON ta.id=v.technician
          LEFT JOIN staff_profiles assigned ON assigned.member_id=ta.member_id
          WHERE v.ticket=t.id ORDER BY v.id DESC LIMIT 50
        ) history),'[]'::json) AS events
        FROM operations_tickets t JOIN auth_accounts a ON a.id=t.reporter
        JOIN staff_profiles p ON p.member_id=a.member_id
        LEFT JOIN auth_accounts b ON b.id=t.technician LEFT JOIN staff_profiles tech ON tech.member_id=b.member_id
        LEFT JOIN operations_equipment e ON e.id=t.equipment
        WHERE $2::boolean OR t.reporter=$1 ORDER BY (t.status='Resolved'),t.opened_at DESC`,[access.actor,access.support]),
      access.support ? db.query(staffSql + ` AND (EXISTS(
        SELECT 1 FROM operations_support_technicians t WHERE t.account_id=a.id)
        OR EXISTS(SELECT 1 FROM auth_account_roles r WHERE r.account_id=a.id AND r.role='operations_manager'))
        ORDER BY p.full_name`) : null,
      access.support ? db.query(staffSql + ' ORDER BY p.full_name') : null,
    ])
    return c.json({equipment:equipment.rows,tickets:tickets.rows,technicians:technicians?.rows ?? [],staff:staff?.rows ?? []})
  }))

  api.post(prefix + '/equipment', c => useSupport(c, async (db,access) => {
    requireSupport(access)
    const asset = check(z.object({assetTag:shortText,label:shortText,kind:shortText,location:shortText,holder:id.nullable()}),
      await c.req.json().catch(() => null))
    if (asset.holder && !(await db.query(staffSql + ' AND a.id=$1',[asset.holder])).rowCount) {
      throw new HttpError(404,'Staff account unavailable')
    }
    const result = await db.query(`INSERT INTO operations_equipment(asset_tag,label,kind,location,holder)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(asset_tag) DO NOTHING RETURNING id`,
      [asset.assetTag.toUpperCase(),asset.label,asset.kind,asset.location,asset.holder])
    if (!result.rowCount) throw new HttpError(409,'This equipment tag already exists')
    return c.json(result.rows[0],201)
  }))

  api.post(prefix + '/tickets', c => useSupport(c, async (db,access) => {
    requireEnabled(access)
    const ticket = check(z.object({title:shortText,description:detail,
      priority:z.enum(['Normal','High','Urgent']),equipment:id.nullable()}),await c.req.json().catch(() => null))
    const result = await db.query(`INSERT INTO operations_tickets(reporter,equipment,title,description,priority)
      SELECT $1,$2,$3,$4,$5 WHERE $2::uuid IS NULL OR EXISTS(
        SELECT 1 FROM operations_equipment e WHERE e.id=$2 AND (e.holder=$1 OR $6::boolean)
      ) RETURNING id,ticket_number`,[access.actor,ticket.equipment,ticket.title,ticket.description,ticket.priority,access.support])
    if (!result.rowCount) throw new HttpError(404,'Equipment unavailable')
    return c.json(result.rows[0],201)
  }))

  api.post(prefix + '/tickets/:ticket/update', c => useSupport(c, async (db,access) => {
    requireSupport(access)
    const ticket = check(id,c.req.param('ticket'))
    const update = check(z.object({status:states,note:detail,technician:id.nullable()}),await c.req.json().catch(() => null))
    if (update.technician) {
      const exists = await db.query(staffSql + ` AND a.id=$1 AND (
        EXISTS(SELECT 1 FROM operations_support_technicians t WHERE t.account_id=a.id)
        OR EXISTS(SELECT 1 FROM auth_account_roles r WHERE r.account_id=a.id AND r.role='operations_manager')
      )`,[update.technician])
      if (!exists.rowCount) throw new HttpError(404,'Technician unavailable')
    }
    const result = await db.query(`WITH updated AS (
      UPDATE operations_tickets SET status=$2,technician=$3 WHERE id=$1 RETURNING id
    ) INSERT INTO operations_ticket_events(ticket,author,technician,status,note)
      SELECT id,$4,$3,$2,$5 FROM updated RETURNING ticket`,[ticket,update.status,update.technician,access.actor,update.note])
    if (!result.rowCount) throw new HttpError(404,'Ticket unavailable')
    return c.json({ok:true})
  }))
}
