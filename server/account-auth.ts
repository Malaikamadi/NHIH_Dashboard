import { getPostgresPool, postgresActive } from './postgres'
import { HttpError } from './errors'
import { hashPassword, verifyPassword, newSessionToken, sessionTokenHash } from './auth-crypto'

let dummy: Promise<string> | undefined
export async function login(username: string,password: string) {
  if (!postgresActive()) throw new HttpError(503,'Accounts unavailable')
  const db=getPostgresPool()
  const key=username.trim()
  const result=key.includes('@') ? await db.query(`SELECT a.id,a.password_hash,a.enabled,p.active
    FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
    JOIN LATERAL (SELECT email FROM auth_invitations WHERE member_id=p.member_id AND consumed_at IS NOT NULL
      ORDER BY consumed_at DESC LIMIT 1) invitation ON true
    WHERE lower(invitation.email)=lower($1) AND a.enabled AND p.active LIMIT 2`,[key])
    : await db.query(`SELECT a.id,a.password_hash,a.enabled,p.active FROM auth_accounts a
      JOIN staff_profiles p ON p.member_id=a.member_id WHERE lower(a.username)=lower($1)`,[key])
  const a=result.rows.length===1 ? result.rows[0] : undefined
  const hash=a?.password_hash ?? await (dummy ??=hashPassword(newSessionToken()))
  const valid=await verifyPassword(password,hash)
  if (!valid || !a?.enabled || !a.active) throw new HttpError(401,'Invalid credentials')
  const token=newSessionToken()
  const inserted=await db.query(`INSERT INTO auth_sessions(token_hash,account_id,expires_at)
    SELECT $1,a.id,now()+interval '8 hours' FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
    WHERE a.id=$2 AND a.enabled AND p.active AND a.password_hash=$3 RETURNING account_id`,[sessionTokenHash(token),a.id,hash])
  if (!inserted.rowCount) throw new HttpError(401,'Invalid credentials')
  return token
}
export async function identity(token:string) {
  if (!postgresActive() || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(401,'Login required')
  const result=await getPostgresPool().query(`SELECT a.id,a.member_id,a.username,p.full_name,p.job_title,
    ARRAY(SELECT role FROM auth_account_roles WHERE account_id=a.id ORDER BY role) AS roles,
    ARRAY(SELECT g.name FROM auth_groups g JOIN auth_group_members m ON m.group_id=g.id WHERE m.account_id=a.id ORDER BY g.name) AS groups
    FROM auth_sessions s JOIN auth_accounts a ON a.id=s.account_id JOIN staff_profiles p ON p.member_id=a.member_id
    WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND a.enabled AND p.active`,[sessionTokenHash(token)])
  if (!result.rows[0]) throw new HttpError(401,'Login required')
  return result.rows[0]
}
export async function logout(token:string) {
  if (/^[A-Za-z0-9_-]{43}$/.test(token) && postgresActive()) await getPostgresPool().query('UPDATE auth_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL',[sessionTokenHash(token)])
}
