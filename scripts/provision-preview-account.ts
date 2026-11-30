import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { getPostgresPool } from '../server/postgres'
import { hashPassword, newSessionToken } from '../server/auth-crypto'

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (url.pathname !== '/nhih_staff_preview' || !['localhost','127.0.0.1'].includes(url.hostname) || process.env.NHIH_ACCOUNTS_PREVIEW !== '1') throw new Error('Isolated preview database required')
  const rl=createInterface({input:stdin,output:stdout})
  let member:string,username:string,group:string,role:string
  try {
    member=(await rl.question('Preview staff member ID: ')).trim()
    username=(await rl.question('Username: ')).trim()
    group=(await rl.question('Functional group: ')).trim()
    role=(await rl.question('Role (staff/program_lead/operations_manager/executive_viewer): ')).trim()
  } finally { rl.close() }
  if (!member || username.length<3 || username.length>100 || !group || group.length>100 || !['staff','program_lead','operations_manager','executive_viewer'].includes(role)) throw new Error('Invalid account details')
  const password=newSessionToken()
  const hash=await hashPassword(password)
  const db=getPostgresPool()
  const c=await db.connect()
  try {
    await c.query('BEGIN')
    const id=randomUUID()
    const a=await c.query('INSERT INTO auth_accounts(id,member_id,username,password_hash,enabled) SELECT $1,member_id,$3,$4,true FROM staff_profiles WHERE member_id=$2 AND active RETURNING id',[id,member,username,hash])
    if (!a.rowCount) throw new Error('Active preview staff profile required')
    for(const r of role==='operations_manager'?['operations_manager','super_admin']:[role]) await c.query('INSERT INTO auth_account_roles(account_id,role) VALUES($1,$2)',[id,r])
    await c.query('INSERT INTO auth_groups(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',[randomUUID(),group])
    await c.query('INSERT INTO auth_group_members(group_id,account_id) SELECT id,$1 FROM auth_groups WHERE lower(name)=lower($2)',[id,group])
    await c.query("INSERT INTO auth_audit(action,target_type,target_id) VALUES('preview_provision','account',$1)",[id])
    await c.query('COMMIT')
    console.log('Preview username:',username,'Temporary preview password:',password)
  } catch(e) { await c.query('ROLLBACK'); throw e } finally { c.release(); await db.end() }
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Provisioning failed');process.exitCode=1})
