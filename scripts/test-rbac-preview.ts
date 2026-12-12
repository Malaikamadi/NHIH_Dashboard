import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { getPostgresPool } from '../server/postgres'
import { newSessionToken, sessionTokenHash } from '../server/auth-crypto'
import { activate } from '../server/staff-activation'
import { login, identity, logout } from '../server/account-auth'
import { directory, send, history, markRead } from '../server/direct-messages'

import { app } from '../server/app'

async function main() {
  const url=new URL(process.env.DATABASE_URL ?? '')
  if (url.pathname!=='/nhih_staff_preview'|| !['127.0.0.1','localhost'].includes(url.hostname)||process.env.NHIH_ACCOUNTS_PREVIEW!=='1'||process.env.PERSISTENCE!=='postgres') throw new Error('Refusing to test outside isolated preview')
  const db=getPostgresPool()
  const tag='rbac'+randomUUID().replaceAll('-','').slice(0,10)
  const participants=[
    {id:tag+'-membera',name:'Preview '+tag+' Alpha',user:tag+'a'},
    {id:tag+'-memberb',name:'Preview '+tag+' Beta',user:tag+'b'},
    {id:tag+'-memberc',name:'Preview '+tag+' Gamma',user:tag+'c'}
  ]
  const inviter=randomUUID(), group=randomUUID(), secondGroup=randomUUID()
  let testCallId: string | undefined
  let onboardingCreated = false
  try {
    // These test objects are removed in finally regardless of assertion outcome.
    await db.query('INSERT INTO staff_profiles(member_id,full_name,job_title,department,active) VALUES($1,$2,$3,$4,true),($5,$6,$7,$8,true),($9,$10,$11,$12,true)',
      [participants[0].id,participants[0].name,'Data Engineer','Data Engineering',participants[1].id,participants[1].name,'Data Engineer','Data Engineering',participants[2].id,participants[2].name,'Data Analyst','Data Analysis'])
    await db.query('INSERT INTO auth_groups(id,name) VALUES($1,$2),($3,$4)',[group,tag+' Engineering',secondGroup,tag+' Analysis'])
    const temporaryHash=(await import('../server/auth-crypto')).hashPassword
    await db.query('INSERT INTO auth_accounts(id,member_id,username,password_hash,enabled) VALUES($1,$2,$3,$4,true)',
      [inviter,participants[2].id,tag+'inviter',await temporaryHash('Temporary!'+newSessionToken())])
    await db.query("INSERT INTO auth_account_roles(account_id,role) VALUES($1,'super_admin'),($1,'operations_manager')",[inviter])
    await db.query('INSERT INTO auth_group_members(group_id,account_id) VALUES($1,$2)',[secondGroup,inviter])
    const tokens=[newSessionToken()]
    const email=['test-alpha@example.invalid','test-beta@example.invalid']
    for(let i=0;i<1;i++) {
      await db.query(`INSERT INTO auth_invitations(id,member_id,email,token_hash,roles,group_id,created_by,expires_at)
        VALUES($1,$2,$3,$4,ARRAY['staff']::text[],$5,$6,now()+interval '1 hour')`,
        [randomUUID(),participants[i].id,email[i],sessionTokenHash(tokens[i]),group,inviter])
      assert.deepEqual(await activate(tokens[i],participants[i].user,'PreviewStrongPassword!'+i),{ok:true})
    }
    const managerSession=newSessionToken()
    await db.query("INSERT INTO auth_sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[sessionTokenHash(managerSession),inviter])
    const staffSession=await login(participants[0].user,'PreviewStrongPassword!0')
    const invite = (session: string) => app.request('http://localhost:8788/api/account/invitations', {
      method: 'POST',
      headers: { origin: 'http://localhost:8788', 'content-type': 'application/json', cookie: 'nhih_session=' + session },
      body: JSON.stringify({ memberId: participants[1].id, email: email[1], group: tag+' Engineering' }),
    })
    assert.equal((await invite(staffSession)).status, 403)
    const first = await invite(managerSession)
    assert.equal(first.status, 201)
    const oldToken = (await first.json()).path.split('#')[1]
    const replacement = await invite(managerSession)
    assert.equal(replacement.status, 201)
    const newToken = (await replacement.json()).path.split('#')[1]
    await assert.rejects(activate(oldToken,participants[1].user,'PreviewStrongPassword!1'), /Invitation invalid or expired/)
    assert.deepEqual(await activate(newToken,participants[1].user,'PreviewStrongPassword!1'),{ok:true})
    let reused=false
    try{await activate(tokens[0],tag+'duplicate','PreviewStrongPassword!0')}catch{reused=true}
    assert(reused,'Invitation must not be reused')
    const sessions=await Promise.all([login(participants[0].user,'PreviewStrongPassword!0'),login(participants[1].user,'PreviewStrongPassword!1')])
    const [a,b]=await Promise.all(sessions.map(identity))
    const manager=await db.query('SELECT role FROM auth_account_roles WHERE account_id=$1 ORDER BY role',[inviter])
    assert.deepEqual(manager.rows.map(r=>r.role),['operations_manager','super_admin'])
    assert(a.roles.includes('staff')&&b.roles.includes('staff'))
    assert(a.groups.includes(tag+' Engineering')&&b.groups.includes(tag+' Engineering'))
    assert(a.id!==b.id,'Distinct people must have distinct identities')
    const workspace = (session: string, path: string, body?: object) =>
      app.request('http://localhost:8788/api/account/workspace' + path, {
        method: body ? 'POST' : 'GET',
        headers: { origin: 'http://localhost:8788', 'content-type': 'application/json', cookie: 'nhih_session=' + session },
        body: body && JSON.stringify(body),
      })
    assert.equal((await workspace(sessions[0], '/' + secondGroup)).status, 403)
    assert.equal((await workspace(sessions[0], '/' + secondGroup + '/documents', {
      title: 'Other team workbook', url: 'https://example.invalid/book', task: null,
    })).status, 403)
    assert.equal((await workspace(sessions[0], '/' + group + '/tasks', {
      title: 'Unauthorized task', owner: a.id, due: '2026-12-04',
    })).status, 403)
    const groupMemberships = (session: string, body?: object) =>
      app.request('http://localhost:8788/api/account/group-memberships', {
        method: body ? 'POST' : 'GET',
        headers: { origin: 'http://localhost:8788', 'content-type': 'application/json', cookie: 'nhih_session=' + session },
        body: body && JSON.stringify(body),
      })
    const membership = { group, account: inviter }
    assert.equal((await groupMemberships(staffSession)).status, 403)
    assert.equal((await groupMemberships(staffSession, membership)).status, 403)
    const savedMembership = await groupMemberships(managerSession, membership)
    assert.equal(savedMembership.status, 200)
    assert.deepEqual(await savedMembership.json(), { added: true, groupId: group })
    assert.deepEqual(await (await groupMemberships(managerSession, membership)).json(), { added: false, groupId: group })
    const groupDirectory = await (await groupMemberships(managerSession)).json()
    assert.deepEqual(groupDirectory.groups.slice(0,5).map((entry: { name: string }) => entry.name),
      ['Data engineering', 'Data analyses', 'Leadership', 'Operations', 'HMIS'])
    const engineer = groupDirectory.staff.find((person: { member_id: string }) => person.member_id === participants[0].id)
    assert.equal(engineer.department, 'Data Engineering')
    assert.equal(engineer.departmentGroup, 'Data engineering')
    const analyst = groupDirectory.staff.find((person: { member_id: string }) => person.member_id === participants[2].id)
    assert.equal(analyst.departmentGroup, 'Data analyses')

    assert(groupDirectory.memberships.some((row: { group_id: string; account_id: string }) =>
      row.group_id === group && row.account_id === inviter))
    const created = await workspace(managerSession, '/' + group + '/tasks', {
      title: 'Validate facility submissions', owner: a.id, due: '2026-12-04',
    })
    assert.equal(created.status, 201)
    const task = (await created.json()).id
    assert.equal((await workspace(sessions[1], '/tasks/' + task + '/update', {
      status: 'Blocked', note: 'Awaiting one submission',
    })).status, 200)
    assert.equal((await workspace(sessions[1], '/' + group + '/documents', {
      title: 'Validation workbook', url: 'https://example.invalid/book', task,
    })).status, 201)
    const personal = await (await workspace(sessions[0], '')).json()
    assert.equal(personal.tasks[0].status, 'Blocked')
    const team = await (await workspace(sessions[1], '/' + group)).json()
    assert.equal(team.tasks[0].updates[0].note, 'Awaiting one submission')
    assert.equal(team.documents[0].task_id, task)
    const peers=await directory(sessions[0])
    assert(peers.some(x=>x.id===b.id))
    const message=await send(sessions[0],b.id,'Private test message')
    const received=await history(sessions[1],a.id)
    assert(received.some(m=>m.id===message.id&&m.body==='Private test message'))
    const notRecipient=await history(sessions[0],inviter)
    assert(!notRecipient.some(m=>m.id===message.id),'Unrelated conversation must be isolated')
    assert(!(await history(managerSession,b.id)).some(m=>m.id===message.id),'Super Admin cannot read private staff messages')
    const unread=await directory(sessions[1])
    assert(unread.find(x=>x.id===a.id)?.unread===1)
    await markRead(sessions[1],a.id,message.id)
    assert((await directory(sessions[1])).find(x=>x.id===a.id)?.unread===0)
    // Cross decimal boundaries and the 50-message history limit.
    const sent = [message]
    for (let i=0;i<65;i++) sent.push(await send(sessions[0],b.id,'Ordering regression '+i))
    const newest = await history(sessions[1],a.id)
    assert.deepEqual(newest.map(m=>m.id),sent.slice(-50).reverse().map(m=>m.id))
    const older = await history(sessions[1],a.id,newest[49].id)
    assert.deepEqual(older.map(m=>m.id),sent.slice(0,-50).reverse().map(m=>m.id))
    await markRead(sessions[1],a.id,newest[0].id)
    assert.equal((await directory(sessions[1])).find(x=>x.id===a.id)?.unread,0)
    const reply = await send(sessions[1],a.id,'Ordering regression reply')
    assert.equal((await history(sessions[0],b.id))[0].id,reply.id)
    await markRead(sessions[0],b.id,reply.id)
    assert.equal((await directory(sessions[0])).find(x=>x.id===b.id)?.unread,0)
    const connect = (session: string, path: string, body?: FormData | object) => {
      const multipart = body instanceof FormData
      return app.request('http://localhost:8788/api/connect/'+path,{
        method:body ? 'POST' : 'GET',
        headers:{origin:'http://localhost:8788',cookie:'nhih_session='+session,
          ...(multipart ? {} : {'content-type':'application/json'})},
        body:multipart ? body : body && JSON.stringify(body),
      })
    }
    const files = new FormData()
    files.append('file',new File(['test attachment'],'test.txt'))
    files.append('file',new File(['row,value'],'report.csv'))
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRuoAAAAASUVORK5CYII=','base64')
    files.append('file',new File([png],'photo.png',{type:'image/png'}))
    files.append('file',new File(['<html>invalid preview</html>'],'invalid.png',{type:'image/png'}))
    const upload = await connect(sessions[0],'messages/'+b.id+'/attachments',files)
    assert.equal(upload.status,201,await upload.clone().text())
    const sentWithFiles = (await (await connect(sessions[1],'messages/'+a.id)).json())[0]
    assert.equal(sentWithFiles.body,'')
    assert.deepEqual(sentWithFiles.attachments.map((file: {name:string})=>file.name),['test.txt','report.csv','photo.png','invalid.png'])
    const attachment = 'attachments/'+sentWithFiles.id+'/'+sentWithFiles.attachments[0].id
    const photo = 'attachments/'+sentWithFiles.id+'/'+sentWithFiles.attachments[2].id+'?view=inline'
    const preview = await connect(sessions[1],photo)
    assert.equal(preview.headers.get('content-type'),'image/png')
    assert.deepEqual(Buffer.from(await preview.arrayBuffer()),png)
    assert.equal((await connect(managerSession,photo)).status,404)
    const invalid = 'attachments/'+sentWithFiles.id+'/'+sentWithFiles.attachments[3].id+'?view=inline'
    assert.equal((await connect(sessions[1],invalid)).status,404)
    const range = await app.request('http://localhost:8788/api/connect/'+photo,{
      headers:{cookie:'nhih_session='+sessions[1],range:'bytes=0-7'},
    })
    assert.equal(range.status,206)
    assert.deepEqual(Buffer.from(await range.arrayBuffer()),png.subarray(0,8))
    assert.equal(await (await connect(sessions[1],attachment)).text(),'test attachment')
    assert.equal((await connect(managerSession,attachment)).status,404)
    assert.equal((await connect(sessions[1],'message-actions/forward',{peer:inviter,ids:[sentWithFiles.id]})).status,200)
    const forwarded = (await (await connect(managerSession,'messages/'+b.id)).json())[0]
    assert.equal(await (await connect(managerSession,'attachments/'+forwarded.id+'/'+forwarded.attachments[0].id)).text(),'test attachment')
    assert.equal((await connect(sessions[1],'message-actions/delete',{ids:[sentWithFiles.id]})).status,200)
    assert.equal((await connect(sessions[1],attachment)).status,404)
    assert.equal((await connect(sessions[0],attachment)).status,200)
    await db.query('DELETE FROM direct_messages WHERE id=ANY($1::bigint[])',[ [sentWithFiles.id,forwarded.id] ])
    await db.query('DELETE FROM direct_message_uploads WHERE id=ANY($1::uuid[])',[
      sentWithFiles.attachments.map((file: {id:string})=>file.id),
    ])
    const directCall = (session: string, path: string, body?: object) =>
      app.request('http://localhost:8788/api/account/direct-calls/'+path,{
        method:body ? 'POST' : 'GET',
        headers:{origin:'http://localhost:8788',cookie:'nhih_session='+session,'content-type':'application/json'},
        body:body && JSON.stringify(body),
      })
    process.env.NHIH_DIRECT_CALLS='0'
    assert.equal((await (await directCall(sessions[0],'config')).json()).enabled,false)
    assert.equal((await directCall(sessions[0],'start',{peer:b.id,offer:'test offer'})).status,404)
    process.env.NHIH_DIRECT_CALLS='1'
    process.env.NHIH_DIRECT_CALL_PILOT_ACCOUNTS=inviter
    assert.equal((await directCall('','config')).status,401)
    assert.equal((await (await directCall(sessions[0],'config')).json()).enabled,true)
    assert.equal((await (await directCall(sessions[1],'config')).json()).enabled,true)
    await db.query('UPDATE auth_accounts SET enabled=false WHERE id=$1',[b.id])
    assert.equal((await directCall(sessions[0],'start',{peer:b.id,offer:'test offer'})).status,404)
    await db.query('UPDATE auth_accounts SET enabled=true WHERE id=$1',[b.id])
    const call = await directCall(sessions[0],'start',{peer:b.id,offer:'test offer'})
    assert.equal(call.status,201)
    testCallId=(await call.json()).id
    assert.equal((await directCall(managerSession,'session/'+testCallId)).status,404)
    const inbox = await (await directCall(sessions[1],'inbox')).json()
    assert(inbox.some((entry: {id: string})=>entry.id===testCallId))
    assert.equal((await directCall(sessions[1],'session/'+testCallId,{action:'accept',answer:'test answer'})).status,200)
    assert.equal((await directCall(sessions[0],'session/'+testCallId,{action:'end'})).status,200)
    const onboarding = (session: string, suffix = '', body?: object) =>
      app.request('http://localhost:8788/api/account/onboarding' + suffix, {
        method: body ? 'POST' : 'GET',
        headers: { origin: 'http://localhost:8788', 'content-type': 'application/json', cookie: 'nhih_session=' + session },
        body: body ? JSON.stringify(body) : undefined,
      })
    const plan = {
      memberId: participants[0].id, supervisor: 'EMR Team Lead', buddy: 'Field Officer',
      orientation: '2026-12-14T10:00:00.000Z', venue: 'Conference Room',
      assignment: 'Review the readiness checklist', access: 'Training environment',
    }
    assert.equal((await onboarding(sessions[0], '/manage', plan)).status, 403)
    assert.equal((await onboarding(managerSession, '/manage', plan)).status, 200)
    onboardingCreated = true
    assert.equal(await (await onboarding(sessions[1])).json(), null)
    const firstGuide = await (await onboarding(sessions[0])).json()
    assert.equal(firstGuide.supervisor, plan.supervisor)
    assert.equal((await onboarding(sessions[0], '/read', { version: firstGuide.guide_version })).status, 200)
    assert.equal((await onboarding(managerSession, '/manage/access', { memberId: plan.memberId, access: plan.access })).status, 200)
    const completedPlan = await (await onboarding(sessions[0])).json()
    assert.ok(completedPlan.guide_read_at && completedPlan.access_ready_at)
    assert.equal((await onboarding(managerSession, '/manage', { ...plan, venue: 'Training Room' })).status, 200)
    assert.equal((await onboarding(sessions[0], '/read', { version: firstGuide.guide_version })).status, 409)
    const revisedPlan = await (await onboarding(sessions[0])).json()
    assert.equal(revisedPlan.guide_read_at, null)
    assert.ok(revisedPlan.access_ready_at)
    await logout(sessions[0])
    let revoked=false
    try{await identity(sessions[0])}catch{revoked=true}
    assert(revoked,'Logout must revoke session')
    console.log('PASS: activation single use; same-group distinct staff; combined manager roles; login; messaging privacy; unread/read; logout')
  } finally {
    if (onboardingCreated) await db.query('DELETE FROM staff_onboarding WHERE member_id=$1',[participants[0].id])
    if (testCallId) await db.query('DELETE FROM staff_direct_calls WHERE id=$1',[testCallId])
    await db.query('DELETE FROM workspace_documents WHERE group_id IN ($1,$2)',[group,secondGroup])
    await db.query('DELETE FROM workspace_task_updates WHERE task_id IN (SELECT id FROM workspace_tasks WHERE group_id IN ($1,$2))',[group,secondGroup])
    await db.query('DELETE FROM workspace_tasks WHERE group_id IN ($1,$2)',[group,secondGroup])
    await db.query('DELETE FROM auth_invitations WHERE member_id=ANY($1::text[])',[participants.map(x=>x.id)])
    await db.query('DELETE FROM direct_messages WHERE sender_id IN (SELECT id FROM auth_accounts WHERE member_id=ANY($1::text[])) OR recipient_id IN (SELECT id FROM auth_accounts WHERE member_id=ANY($1::text[]))',[participants.map(x=>x.id)])
    await db.query('DELETE FROM auth_audit WHERE actor_id IN (SELECT id FROM auth_accounts WHERE member_id=ANY($1::text[])) OR target_id IN (SELECT id::text FROM auth_accounts WHERE member_id=ANY($1::text[]))',[participants.map(x=>x.id)])
    await db.query('DELETE FROM auth_sessions WHERE account_id IN (SELECT id FROM auth_accounts WHERE member_id=ANY($1::text[]))',[participants.map(x=>x.id)])
    await db.query('DELETE FROM auth_account_roles WHERE account_id IN (SELECT id FROM auth_accounts WHERE member_id=ANY($1::text[]))',[participants.map(x=>x.id)])
    await db.query('DELETE FROM auth_group_members WHERE account_id IN (SELECT id FROM auth_accounts WHERE member_id=ANY($1::text[]))',[participants.map(x=>x.id)])
    await db.query('DELETE FROM auth_accounts WHERE member_id=ANY($1::text[])',[participants.map(x=>x.id)])
    await db.query('DELETE FROM auth_groups WHERE id IN ($1,$2)',[group,secondGroup])
    await db.query('DELETE FROM staff_profiles WHERE member_id=ANY($1::text[])',[participants.map(x=>x.id)])
    await db.end()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
