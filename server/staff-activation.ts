import { ensureHubFeed } from './hub-feed-storage'
import { randomUUID } from 'node:crypto'
import { getPostgresPool, postgresActive } from './postgres'
import { HttpError } from './errors'
import { hashPassword, sessionTokenHash } from './auth-crypto'

export async function activate(token:string,username:string,password:string) {
  if (!postgresActive()) throw new HttpError(503,'Accounts unavailable')
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,99}$/.test(username) || password.length<12 || Buffer.byteLength(password)>1024) throw new HttpError(400,'Invalid activation details')
  const db=getPostgresPool()
  const key=sessionTokenHash(token)
  const candidate=await db.query('SELECT id FROM auth_invitations WHERE token_hash=$1 AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now()',[key])
  if (!candidate.rowCount) throw new HttpError(404,'Invitation invalid or expired')
  const hash=await hashPassword(password)
  await ensureHubFeed(db)
  const c=await db.connect()
  try {
    await c.query('BEGIN')
    const result=await c.query(`SELECT i.* FROM auth_invitations i JOIN staff_profiles p ON p.member_id=i.member_id
      WHERE i.token_hash=$1 AND i.consumed_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() AND p.active FOR UPDATE OF i,p`,[key])
    const i=result.rows[0]
    if (!i) throw new HttpError(404,'Invitation invalid or expired')
    const id=randomUUID()
    await c.query('INSERT INTO auth_accounts(id,member_id,username,password_hash,enabled) VALUES($1,$2,$3,$4,true)',[id,i.member_id,username,hash])
    await c.query('INSERT INTO auth_account_roles(account_id,role) SELECT $1,unnest($2::text[])',[id,i.roles])
    await c.query('INSERT INTO auth_group_members(group_id,account_id) VALUES($1,$2)',[i.group_id,id])
    await c.query('UPDATE auth_invitations SET consumed_at=now() WHERE id=$1',[i.id])
    await c.query("INSERT INTO auth_audit(actor_id,action,target_type,target_id) VALUES($1::uuid,'activate','account',$1::uuid::text)",[id])
    await c.query(`INSERT INTO hub_feed_posts(author,kind,title,body,source_key)
      SELECT $1::uuid,'shoutout','Welcome to NHIH Connect, ' || split_part(trim(full_name),' ',1) || '!',
        'Glad to have you here. This is where we share updates, ask for help, and celebrate the work we get done together. Team, please drop a hello and help ' ||
        split_part(trim(full_name),' ',1) || ' feel at home.',
        'welcome:' || $1::uuid::text
      FROM staff_profiles WHERE member_id=$2 ON CONFLICT(source_key) DO NOTHING`,[id,i.member_id])
    await c.query('COMMIT')
    return {ok:true}
  } catch(e) {
    await c.query('ROLLBACK')
    if ((e as {code?:string}).code==='23505') throw new HttpError(409,'Username unavailable or account already exists')
    throw e
  } finally { c.release() }
}
