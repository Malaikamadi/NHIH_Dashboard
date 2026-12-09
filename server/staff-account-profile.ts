import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { hashPassword, sessionTokenHash, verifyPassword } from './auth-crypto'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

const maxAvatarBytes = 512 * 1024
const prefix = '/account/profile'
let schemaReady: Promise<void> | undefined

export async function profileDb() {
  const db = getPostgresPool()
  schemaReady ??= (async () => {
    const result = await db.query("SELECT to_regclass('staff_account_details') IS NOT NULL AS ready")
    if (!result.rows[0].ready) {
      const sql = await readFile(resolve('db/staff-account-profile.sql'),'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-staff-account-profile'));" + sql)
    }
  })().catch(error => { schemaReady = undefined; throw error })
  await schemaReady
  return db
}

const profileInput = z.object({
  fullName:z.string().trim().min(1).max(200),
  email:z.union([z.email().max(254),z.literal('')]),
  phone:z.string().trim().max(40),
  designation:z.string().trim().min(1).max(150),
  about:z.string().trim().max(1200),
  photo:z.enum(['keep','remove','replace']),
})

export function registerStaffAccountProfile(api: Hono, onStaffChanged?: () => void) {
  api.get(prefix,async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const db = await profileDb()
    const {rows:[profile]} = await db.query(`SELECT p.full_name AS "fullName",p.job_title AS designation,p.phone,
      COALESCE(d.email,NULLIF(n.email,''),(SELECT i.email FROM auth_invitations i WHERE i.member_id=p.member_id
        AND i.consumed_at IS NOT NULL ORDER BY i.consumed_at DESC LIMIT 1),'') AS email,
      COALESCE(d.about,'') AS about,p.updated_at AS "updatedAt", d.avatar IS NOT NULL AS "hasAvatar"
      FROM staff_profiles p LEFT JOIN staff_account_details d ON d.account_id=$2
      LEFT JOIN member_notifications n ON n.member_id=p.member_id
      WHERE p.member_id=$1 AND p.active`,[actor.member_id,actor.id])
    if (!profile) throw new HttpError(404,'Staff profile unavailable')
    return c.json({...profile,username:actor.username,groups:actor.groups})
  })

  api.post(prefix,bodyLimit({maxSize:maxAvatarBytes+65536}),async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const form = await c.req.parseBody().catch(() => null)
    const input = profileInput.safeParse(form)
    if (!input.success) throw new HttpError(400,'Check your name, email address and designation')
    const {fullName,email,phone,designation,about,photo} = input.data
    const file = form?.avatar
    let avatar: Buffer | null = null
    if (photo==='replace') {
      if (!(file instanceof File) || file.type!=='image/jpeg' || file.size<4 || file.size>maxAvatarBytes) {
        throw new HttpError(400,'Choose a valid profile picture')
      }
      avatar=Buffer.from(await file.arrayBuffer())
      if (!avatar.subarray(0,3).equals(Buffer.from([255,216,255])) ||
          !avatar.subarray(-2).equals(Buffer.from([255,217]))) throw new HttpError(400,'Choose a valid profile picture')
    }
    const db = await profileDb()
    const client = await db.connect()
    try {
      await client.query('BEGIN')
      await client.query('SELECT pg_advisory_xact_lock(681902)')
      const result = await client.query(`WITH profile AS (
      UPDATE staff_profiles p SET full_name=$3,job_title=$4,phone=$5,updated_at=now()
      FROM auth_accounts a
      WHERE p.member_id=$1 AND a.id=$2 AND a.member_id=p.member_id AND a.enabled AND p.active
      RETURNING p.member_id,p.updated_at
    ), member AS (
      UPDATE members m SET name=$3,role=$4,initials=upper(left($3,1))
      FROM profile p WHERE m.id=p.member_id
    ), notifications AS (
      INSERT INTO member_notifications(member_id,member_name,email,enabled)
      SELECT member_id,$3,$6,false FROM profile
      ON CONFLICT(member_id) DO UPDATE SET member_name=excluded.member_name,email=excluded.email,
        enabled=member_notifications.enabled AND excluded.email<>'',updated_at=now()
    ) INSERT INTO staff_account_details(account_id,email,about,avatar)
      SELECT $2,$6,$7,$8 FROM profile ON CONFLICT(account_id) DO UPDATE
      SET email=excluded.email,about=excluded.about,
        avatar=CASE WHEN $9='keep' THEN staff_account_details.avatar ELSE excluded.avatar END
      RETURNING avatar IS NOT NULL AS "hasAvatar",(SELECT updated_at FROM profile) AS "updatedAt"`,[actor.member_id,actor.id,fullName,designation,phone,email,about,avatar,photo])
    if (!result.rowCount) throw new HttpError(404,'Staff profile unavailable')
      await client.query('COMMIT')
      onStaffChanged?.()
      return c.json({fullName,email,phone,designation,about,hasAvatar:result.rows[0].hasAvatar,updatedAt:result.rows[0].updatedAt,username:actor.username,groups:actor.groups})
    } catch (error) {
      await client.query('ROLLBACK')
      if ((error as {code?:string}).code==='23505') throw new HttpError(409,'That email is already assigned to another staff record')
      throw error
    } finally {client.release()}
  })

  api.get(prefix+'/avatar',async c => {
    const actor=await identity(getCookie(c,'nhih_session') ?? '')
    const db=await profileDb()
    const {rows:[file]}=await db.query('SELECT avatar FROM staff_account_details WHERE account_id=$1',[actor.id])
    if (!file?.avatar) throw new HttpError(404,'No custom profile picture')
    return c.body(new Uint8Array(file.avatar),200,{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'})
  })

  api.post(prefix+'/password',async c => {
    const token=getCookie(c,'nhih_session') ?? ''
    const actor=await identity(token)
    const input=z.object({current:z.string().min(1).max(1024),password:z.string().min(12).max(1024)})
      .safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400,'Use at least 12 characters for the new password')
    const db=getPostgresPool()
    const {rows:[account]}=await db.query('SELECT password_hash FROM auth_accounts WHERE id=$1 AND enabled',[actor.id])
    if (!account || !await verifyPassword(input.data.current,account.password_hash)) {
      throw new HttpError(400,'Current password is incorrect')
    }
    if (input.data.current===input.data.password) throw new HttpError(400,'Choose a different password')
    const tokenHash=sessionTokenHash(token)
    const result=await db.query(`WITH changed AS (
      UPDATE auth_accounts a SET password_hash=$2 WHERE a.id=$1 AND a.password_hash=$3 AND a.enabled
      AND EXISTS(SELECT 1 FROM auth_sessions s WHERE s.token_hash=$4 AND s.account_id=a.id AND s.revoked_at IS NULL AND s.expires_at>now())
      RETURNING a.id
    ), revoked AS (
      UPDATE auth_sessions s SET revoked_at=now() FROM changed
      WHERE s.account_id=changed.id AND s.token_hash<>$4 AND s.revoked_at IS NULL
    ), audit AS (
      INSERT INTO auth_audit(actor_id,action,target_type,target_id)
      SELECT id,'password_changed','account',id::text FROM changed
    ) SELECT id FROM changed`,[actor.id,await hashPassword(input.data.password),account.password_hash,tokenHash])
    if (!result.rowCount) throw new HttpError(409,'Your account changed. Sign in and try again.')
    return c.json({ok:true})
  })
}
