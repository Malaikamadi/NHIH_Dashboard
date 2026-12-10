import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { newSessionToken, sessionTokenHash } from '../server/auth-crypto'
import { getPostgresPool } from '../server/postgres'
import { app } from '../server/app'

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (url.pathname !== '/nhih_staff_preview' || !['127.0.0.1','localhost'].includes(url.hostname)
      || process.env.NHIH_ACCOUNTS_PREVIEW !== '1' || process.env.PERSISTENCE !== 'postgres') {
    throw new Error('Refusing to test outside isolated preview')
  }

  const db = getPostgresPool()
  const group = randomUUID()
  const people = Array.from({length:3}, () => ({id:randomUUID(), token:newSessionToken()}))
  const [owner, teammate, recipient] = people
  const origin = 'http://localhost:8788'
  const base = origin + '/api/account/personal-files/'
  const send = (person: typeof owner, path: string, body?: object) =>
    app.request(base + path, {
      method:body ? 'POST' : 'GET',
      headers:{origin,cookie:'nhih_session='+person.token,'content-type':'application/json'},
      body:body && JSON.stringify(body),
    })
  async function ok(person: typeof owner, path: string, body?: object) {
    const response = await send(person,path,body)
    assert(response.ok, path + ': ' + response.status + ' ' + (await response.clone().text()))
    return response.json()
  }
  async function upload(person: typeof owner, folder: string, team?: string) {
    const form = new FormData()
    form.set('file', new File(['testing'], 'report.txt',{type:'text/plain'}))
    form.set('folder',folder)
    if (team) form.set('group',team)
    const response = await app.request(base+'upload',{
      method:'POST',headers:{origin,cookie:'nhih_session='+person.token},body:form,
    })
    assert.equal(response.status,201,await response.clone().text())
    return (await response.json()).id as string
  }
  try {
    for (const person of people) {
      await db.query("INSERT INTO staff_profiles(member_id,full_name,job_title,active) VALUES($1,'File test','Staff',true)",[person.id])
      await db.query("INSERT INTO auth_accounts(id,member_id,username,password_hash,enabled) VALUES($1,$2,$2,'unused',true)",[person.id,person.id])
      await db.query("INSERT INTO auth_sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[sessionTokenHash(person.token),person.id])
    }
    await db.query('INSERT INTO auth_groups(id,name) VALUES($1,$2)',[group,'Files '+group])
    await db.query('INSERT INTO auth_group_members(group_id,account_id) VALUES($1,$2),($1,$3)',[group,owner.id,teammate.id])
    const personal = (await ok(owner,'folders',{name:'Personal folder'})).id as string
    const nested = (await ok(owner,'folders',{name:'Subfolder',folder:personal})).id as string
    const team = (await ok(owner,'folders',{name:'Team folder',group})).id as string
    assert.equal((await send(recipient,'list?group='+group)).status,403)
    assert.equal((await send(owner,'folders',{name:'Wrong scope',folder:team})).status,404)

    const teamFile = await upload(teammate,team,group)
    assert.equal((await send(owner,teamFile+'/download')).status,200)
    assert.equal((await send(recipient,teamFile+'/download')).status,404)
    await ok(owner,'folders/'+team+'/share',{group,recipient:'everyone'})
    assert.equal((await send(recipient,teamFile+'/download')).status,200)
    assert((await ok(recipient,'list')).sharedFolders.some((item: {id:string}) => item.id===team))
    assert.equal((await send(recipient,'folders/'+team+'/rename',{group,name:'Denied'})).status,403)
    await ok(owner,'folders/'+team+'/revoke',{group,recipient:'everyone'})
    assert.equal((await send(recipient,teamFile+'/download')).status,404)

    await ok(owner,'folders/'+personal+'/share',{recipient:recipient.id})
    const file = await upload(owner,nested)
    const shared = await ok(recipient,'list')
    assert.equal(shared.sharedFolders.find((item: {id:string}) => item.id===nested).parent_id,personal)
    assert.equal(shared.shared.find((item: {id:string}) => item.id===file).folder_id,nested)
    assert.equal((await send(recipient,file+'/download')).status,200)
    assert.equal((await send(teammate,file+'/download')).status,404)
    assert.equal((await send(owner,'folders/'+personal+'/move',{folder:nested})).status,400)
    await ok(owner,'folders/'+nested+'/rename',{name:'Reports'})
    await ok(owner,file+'/rename',{name:'Updated.txt'})
    await ok(owner,file+'/copy',{folder:null,name:'Copy.txt'})
    assert((await ok(owner,'list')).files.some((item: {name:string}) => item.name==='Copy.txt'))
    await ok(owner,'folders/'+personal+'/trash',{})
    assert.equal((await send(recipient,file+'/download')).status,404)
    await ok(owner,'folders/'+personal+'/restore',{})
    assert.equal(await (await send(recipient,file+'/download')).text(),'testing')
    await ok(owner,file+'/move',{folder:null})
    assert.equal((await send(recipient,file+'/download')).status,404)
    await ok(owner,file+'/share',{recipient:'everyone'})
    assert.equal((await send(teammate,file+'/download')).status,200)
    await ok(owner,file+'/revoke',{recipient:'everyone'})
    assert.equal((await send(teammate,file+'/download')).status,404)
    console.log('PASS: personal and team folder creation, inherited sharing, everyone, revocation, and file management')
  } finally {
    const ids = people.map(person => person.id)
    await db.query('DELETE FROM personal_files WHERE owner_id=ANY($1::uuid[])',[ids])
    await db.query('DELETE FROM personal_folders WHERE owner_id=ANY($1::uuid[])',[ids])
    await db.query('DELETE FROM auth_group_members WHERE group_id=$1',[group])
    await db.query('DELETE FROM auth_groups WHERE id=$1',[group])
    await db.query('DELETE FROM auth_sessions WHERE account_id=ANY($1::uuid[])',[ids])
    await db.query('DELETE FROM auth_accounts WHERE id=ANY($1::uuid[])',[ids])
    await db.query('DELETE FROM staff_profiles WHERE member_id=ANY($1::text[])',[ids])
    await db.end()
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})
