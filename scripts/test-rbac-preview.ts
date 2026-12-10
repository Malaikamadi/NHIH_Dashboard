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
    const live = (session: string, path: string, body?: object) =>
      app.request('http://localhost:8788/api/account/live' + path, {
        method: body ? 'POST' : 'GET',
        headers: { origin: 'http://localhost:8788', 'content-type': 'application/json', cookie: 'nhih_session=' + session },
        body: body && JSON.stringify(body),
      })
    const createRoom = async (session: string, listed: boolean, scheduledFor: string | null = null) => {
      const response = await live(session, '/sessions', {name: tag, listed, scheduledFor})
      assert.equal(response.status, 201)
      return (await response.json()).id as string
    }
    const privateRoom = await createRoom(sessions[0], false)
    const scheduledRoom = await createRoom(sessions[0], true, new Date(Date.now() + 3600000).toISOString())
    const managerRooms = await (await live(managerSession, '/sessions')).json()
    const managedRoom = managerRooms.find((room: {id: string}) => room.id === privateRoom)
    assert.equal(managedRoom.can_end, true)
    assert.equal(managedRoom.can_join, false)
    assert.equal(managedRoom.code, null)
    const staffRooms = await (await live(sessions[1], '/sessions')).json()
    assert(!staffRooms.some((room: {id: string}) => room.id === privateRoom))
    assert.equal((await live(managerSession, '/session/' + privateRoom + '/join', {})).status, 404)
    assert.equal((await live(sessions[1], '/session/' + privateRoom + '/end', {})).status, 403)
    assert.equal((await live(sessions[1], '/sessions/end-all', {})).status, 403)
    assert.equal((await live(managerSession, '/session/' + scheduledRoom + '/start', {})).status, 403)
    assert.equal((await live(managerSession, '/session/' + scheduledRoom + '/end', {})).status, 403)
    assert.equal((await live(sessions[0], '/session/' + privateRoom + '/join', {})).status, 200)
    assert.equal((await live(managerSession, '/session/' + privateRoom + '/end', {})).status, 200)
    assert.equal((await live(sessions[0], '/session/' + privateRoom + '/state', {})).status, 409)
    await createRoom(sessions[0], true)
    await createRoom(sessions[1], false)
    assert.deepEqual(await (await live(managerSession, '/sessions/end-all', {})).json(), {ended: 2})
    const remainingRooms = await (await live(managerSession, '/sessions')).json()
    assert.deepEqual(remainingRooms.map((room: {id: string}) => room.id), [scheduledRoom])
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
    await logout(sessions[0])
    let revoked=false
    try{await identity(sessions[0])}catch{revoked=true}
    assert(revoked,'Logout must revoke session')
    console.log('PASS: activation single use; same-group distinct staff; combined manager roles; login; messaging privacy; unread/read; logout')
  } finally {
    await db.query('DELETE FROM live_rooms WHERE session_name=$1',[tag])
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
