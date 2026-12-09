import { profileDb } from './staff-account-profile'
import { getPostgresPool, postgresActive } from './postgres'
import { HttpError } from './errors'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

const field = z.string().trim().max(200)
export const profile = z.object({full_name:field.min(1),job_title:field.min(1),username:field,staff_number:field,department:field,phone:field,joined_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')),active:z.boolean(),email:z.string().trim().email().or(z.literal('')),notifications_enabled:z.boolean()})
export const presence = z.object({status:z.enum(['at_hub','field_assignment','external_meeting','remote','leave','checked_out','unavailable']),destination:field,purpose:z.string().trim().max(1000),task_id:field,expected_return_at:z.string().datetime().or(z.literal(''))})
function pool(){if(!postgresActive())throw new HttpError(503,'Workforce requires PostgreSQL');return getPostgresPool()}
async function accountProfilesAvailable(db: ReturnType<typeof getPostgresPool>) {
 const {rows} = await db.query("SELECT to_regclass('auth_accounts') IS NOT NULL AND to_regclass('auth_invitations') IS NOT NULL AS ready")
 if (rows[0].ready) await profileDb()
 return Boolean(rows[0].ready)
}
export async function listStaff(){
 const db=pool()
 const sharedProfiles=await accountProfilesAvailable(db)
 const staff=await db.query(`SELECT p.*, e.status,e.destination,e.purpose,e.task_id,e.expected_return_at,e.recorded_at,
 ${sharedProfiles ? `COALESCE(d.email,NULLIF(n.email,''),(SELECT i.email FROM auth_invitations i
 WHERE i.member_id=p.member_id AND i.consumed_at IS NOT NULL ORDER BY i.consumed_at DESC LIMIT 1),'') AS email,
 COALESCE(d.about,'') AS about,d.avatar IS NOT NULL AS has_avatar` : "COALESCE(n.email,'') AS email,'' AS about,false AS has_avatar"},
 COALESCE(n.enabled,false) AS notifications_enabled,
 (SELECT count(*)::int FROM tasks t WHERE t.assigned_to::jsonb ? p.member_id AND t.status <> 'completed') AS open_tasks
 FROM staff_profiles p LEFT JOIN LATERAL (SELECT * FROM staff_presence_events WHERE member_id=p.member_id ORDER BY recorded_at DESC,id DESC LIMIT 1) e ON true
 LEFT JOIN member_notifications n ON n.member_id=p.member_id
 ${sharedProfiles ? 'LEFT JOIN auth_accounts a ON a.member_id=p.member_id LEFT JOIN staff_account_details d ON d.account_id=a.id' : ''} ORDER BY p.active DESC,p.full_name`)
 const history=await db.query('SELECT e.*,p.full_name FROM staff_presence_events e JOIN staff_profiles p USING(member_id) ORDER BY e.recorded_at DESC,e.id DESC LIMIT 200')
 const tasks=await db.query("SELECT id,title FROM tasks WHERE status <> 'completed' ORDER BY title")
 return {staff:staff.rows,history:history.rows,tasks:tasks.rows}
}
export async function saveStaff(id:string|null,p:z.infer<typeof profile>){
 const db=pool()
 const sharedProfiles=await accountProfilesAvailable(db)
 const c=await db.connect()
 try{
 await c.query('BEGIN')
 await c.query('SELECT pg_advisory_xact_lock(681902)')
 if(p.notifications_enabled&&!p.email)throw new HttpError(400,'Email required for notifications')
 const member=id??'staff-'+randomUUID()
 const old=await c.query('SELECT active FROM staff_profiles WHERE member_id=$1 FOR UPDATE',[member])
 if(id&&!old.rowCount)throw new HttpError(404,'Staff not found')
 await c.query(`INSERT INTO staff_profiles(member_id,full_name,job_title,username,staff_number,department,phone,joined_on,active)
 VALUES($1,$2,$3,NULLIF($4,''),NULLIF($5,''),$6,$7,NULLIF($8,'')::date,$9)
 ON CONFLICT(member_id) DO UPDATE SET full_name=excluded.full_name,job_title=excluded.job_title,username=excluded.username,staff_number=excluded.staff_number,department=excluded.department,phone=excluded.phone,joined_on=excluded.joined_on,active=excluded.active,updated_at=now()`,[member,p.full_name,p.job_title,p.username,p.staff_number,p.department,p.phone,p.joined_on,p.active])
 await c.query(`INSERT INTO members(id,name,role,initials) VALUES($1,$2,$3,upper(left($2,1))) ON CONFLICT(id) DO UPDATE SET name=excluded.name,role=excluded.role,initials=excluded.initials`,[member,p.full_name,p.job_title])
 await c.query(`INSERT INTO member_notifications(member_id,member_name,email,enabled) VALUES($1,$2,$3,$4) ON CONFLICT(member_id) DO UPDATE SET member_name=excluded.member_name,email=excluded.email,enabled=excluded.enabled,updated_at=now()`,[member,p.full_name,p.email,p.active&&p.notifications_enabled])
 if(sharedProfiles) await c.query(`INSERT INTO staff_account_details(account_id,email)
 SELECT id,$2 FROM auth_accounts WHERE member_id=$1
 ON CONFLICT(account_id) DO UPDATE SET email=excluded.email`,[member,p.email])
 await c.query('INSERT INTO staff_profile_audit(member_id,action) VALUES($1,$2)',[member,!id?'create':old.rows[0].active!==p.active?(p.active?'reactivate':'deactivate'):'edit'])
 if(id&&old.rows[0].active!==p.active)await c.query("INSERT INTO staff_presence_events(member_id,status) VALUES($1,'unavailable')",[member])
 await c.query('COMMIT')
 return {ok:true,member_id:member}
 }catch(e){await c.query('ROLLBACK');if((e as {code?:string}).code==='23505')throw new HttpError(409,'Username, staff number or email already exists');throw e}finally{c.release()}
}
export async function staffAvatar(member: string) {
 const db=pool()
 await profileDb()
 const {rows:[file]}=await db.query(`SELECT d.avatar FROM staff_account_details d
   JOIN auth_accounts a ON a.id=d.account_id WHERE a.member_id=$1`,[member])
 if(!file?.avatar) throw new HttpError(404,'No custom profile picture')
 return new Response(new Uint8Array(file.avatar),{headers:{
   'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store',
 }})
}
export async function recordPresence(id:string,p:z.infer<typeof presence>){
 if(['field_assignment','external_meeting'].includes(p.status)&&(!p.destination||!p.purpose))throw new HttpError(400,'Destination and purpose required')
 if(p.expected_return_at&&Date.parse(p.expected_return_at)<=Date.now())throw new HttpError(400,'Expected return must be in the future')
 const c=await pool().connect()
 try{await c.query('BEGIN')
 const staff=await c.query('SELECT active FROM staff_profiles WHERE member_id=$1 FOR UPDATE',[id])
 if(!staff.rows[0]?.active)throw new HttpError(409,'Staff is not active')
 if(p.task_id&&!(await c.query('SELECT id FROM tasks WHERE id=$1',[p.task_id])).rowCount)throw new HttpError(400,'Task not found')
 await c.query("INSERT INTO staff_presence_events(member_id,status,destination,purpose,task_id,expected_return_at) VALUES($1,$2,$3,$4,NULLIF($5,''),NULLIF($6,'')::timestamptz)",[id,p.status,p.destination,p.purpose,p.task_id,p.expected_return_at])
 await c.query('COMMIT');return {ok:true}
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
