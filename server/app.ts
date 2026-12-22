import { bodyLimit } from 'hono/body-limit'
import { sendInvitationEmail } from './invitation-email'
import type { Context } from 'hono'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { buildOpsReport, parseReportPeriod, reportToHtml } from '../src/utils/report'
import { uid } from '../src/utils/time'
import * as repo from './db'
import { HttpError } from './errors'
import { assertVisitorOperatorAccess, isValidOperatorCode } from './operator'
import { broadcast, clientCount, subscribe } from './hub'
import * as visitors from './visitors'
import * as notifications from './team-notifications'
import {
  actionCreate,
  actionPatch,
  activityCreate,
  activityPatch,
  convertBody,
  hubLogCreate,
  hubLogPatch,
  meetingCreate,
  meetingPatch,
  restoreBody,
  taskCreate,
  taskPatch,
  visitorWalkInCreate,
} from './validate'

import * as power from './power'
import * as staff from './staff'
import * as accounts from './account-auth'
import { registerHubFeed } from './hub-feed'
import { registerStaffAnnouncements } from './staff-announcements'
import { registerStaffOnboarding } from './staff-onboarding'
import { registerStaffAccountProfile } from './staff-account-profile'
import * as chat from './direct-messages'
import * as activation from './staff-activation'
import { getPostgresPool } from './postgres'
import { newSessionToken, sessionTokenHash } from './auth-crypto'
import { accountPage } from './account-pages'
import { registerTeamWorkspace } from './team-workspace'
import { registerPersonalFiles } from './personal-files'
import { registerDirectCalls } from './direct-calls'
import { registerLiveRoom } from './live-room'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { extractClientIp, LoginRateLimiter } from './rate-limit'
import { registerStaffVerification } from './staff-verification'
const api = new Hono()

api.use('*', logger())
api.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'X-Operator-Code'],
  }),
)

api.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  c.header('CDN-Cache-Control', 'no-store')
  c.header('Vercel-CDN-Cache-Control', 'no-store')
})

function isVisitorPath(path: string): boolean {
  return (
    path === '/visitors' ||
    path.startsWith('/visitors/') ||
    path === '/api/visitors' ||
    path.startsWith('/api/visitors/')
  )
}

function isVisitorSummaryPath(path: string): boolean {
  return path === '/visitors/summary' || path === '/api/visitors/summary'
}

api.use('*', async (c, next) => {
  const path = c.req.path
  if (c.req.method === 'OPTIONS') return next()
  if (/^(?:\/api)?\/(?:account|connect)\//.test(path) || /^(?:\/api)?\/staff\/workspace$/.test(path)) {
    if (process.env.NHIH_ACCOUNTS_PREVIEW !== '1') throw new HttpError(404, 'Not available')
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const origin = c.req.header('origin')
      if (!origin || origin !== process.env.NHIH_ACCOUNT_ORIGIN) throw new HttpError(403,'Invalid origin')
    }
    return next()
  }
  if (isVisitorPath(path)) {
    if (isVisitorSummaryPath(path) && (c.req.method === 'GET' || c.req.method === 'HEAD')) {
      return next()
    }
    const given = c.req.header('x-operator-code') ?? ''
    assertVisitorOperatorAccess(given)
    return next()
  }
  if (c.req.method === 'GET' || c.req.method === 'HEAD') return next()
  if (c.req.method === 'POST' && (path === '/notification-ack' || path === '/api/notification-ack')) return next()
  if (
    path === '/unlock' ||
    path === '/operator/unlock' ||
    path.endsWith('/unlock') ||
    path.endsWith('/operator/unlock')
  ) {
    return next()
  }
  const given = c.req.header('x-operator-code') ?? ''
  if (!isValidOperatorCode(given)) {
    throw new HttpError(401, 'Operator access required')
  }
  return next()
})

async function push(state?: Awaited<ReturnType<typeof repo.getState>>) {
  const next = state ?? (await repo.getState())
  broadcast(next)
  return next
}

async function readBody<T>(c: { req: { json: () => Promise<unknown> } }, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown
  try {
    raw = await c.req.json()
  } catch {
    throw new HttpError(400, 'Invalid JSON')
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid request')
  }
  return parsed.data
}

api.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: err.message }, err.status)
  }
  console.error(err)
  return c.json({ error: err instanceof Error ? err.message : 'Internal server error' }, 500)
})

api.get('/health', async (c) =>
  c.json({
    ok: true,
    service: 'nhih-ops-api',
    storage: repo.persistence(),
    storageStatus: repo.persistenceStatus(),
    clients: clientCount(),
    at: new Date().toISOString(),
  }),
)

api.post('/unlock', async (c) => {
  const body = await readBody(c, z.object({ code: z.string().trim().min(1, 'Access code is required') }))
  if (!isValidOperatorCode(body.code)) throw new HttpError(401, 'Invalid access code')
  return c.json({ ok: true })
})

api.post('/operator/unlock', async (c) => {
  const body = await readBody(c, z.object({ code: z.string().trim().min(1, 'Access code is required') }))
  if (!isValidOperatorCode(body.code)) throw new HttpError(401, 'Invalid access code')
  return c.json({ ok: true })
})

api.get('/power/status',async c=>c.json(await power.powerStatus()))
api.get('/power/history',async c=>{assertVisitorOperatorAccess(c.req.header('x-operator-code')??'');return c.json(await power.powerHistory())})
api.post('/power/status',async c=>{assertVisitorOperatorAccess(c.req.header('x-operator-code')??'');const body=await readBody(c,z.object({source:z.enum(['grid','generator']),reason:z.string().trim().max(500).default('')}));return c.json(await power.changePower(body.source,body.reason))})
function refreshStaffRoster() {
  void push().catch(error => console.error('Could not refresh staff roster',error))
}
api.get('/staff/:id/avatar',async c=>{
  assertVisitorOperatorAccess(c.req.header('x-operator-code')??'')
  return staff.staffAvatar(c.req.param('id'))
})
api.get('/staff',async c=>{assertVisitorOperatorAccess(c.req.header('x-operator-code')??'');return c.json(await staff.listStaff())})
api.post('/staff',async c=>{assertVisitorOperatorAccess(c.req.header('x-operator-code')??'');return c.json(await staff.saveStaff(null,await readBody(c,staff.profile)),201)})
api.patch('/staff/:id',async c=>{
  assertVisitorOperatorAccess(c.req.header('x-operator-code')??'')
  const saved=await staff.saveStaff(c.req.param('id'),await readBody(c,staff.profile))
  refreshStaffRoster()
  return c.json(saved)
})
api.post('/staff/:id/presence',async c=>{assertVisitorOperatorAccess(c.req.header('x-operator-code')??'');return c.json(await staff.recordPresence(c.req.param('id'),await readBody(c,staff.presence)))})

const memberInput = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  role: z.string().trim().min(1, 'Role is required').max(150),
}).strict()
api.post('/members', async c => {
  const input = await readBody(c, memberInput)
  return c.json(await push(await repo.saveMember(uid('m'), input, true)), 201)
})
api.patch('/members/:id', async c => {
  const input = await readBody(c, memberInput)
  return c.json(await push(await repo.saveMember(c.req.param('id'), input)))
})

api.get('/state', async (c) => c.json(await repo.getState()))

api.get('/report', async (c) => {
  const period = parseReportPeriod(c.req.query('period'))
  const report = buildOpsReport(await repo.getState(), period)
  if (c.req.query('format') === 'html') {
    c.header('Content-Disposition', `inline; filename="NHIH-${period.toLowerCase()}-ops-report.html"`)
    return c.html(reportToHtml(report))
  }
  return c.json(report)
})

api.get('/reports/weekly', async (c) => {
  const period = parseReportPeriod(c.req.query('period') ?? 'Weekly')
  const report = buildOpsReport(await repo.getState(), period)
  if (c.req.query('format') === 'html') {
    c.header('Content-Disposition', `inline; filename="NHIH-${period.toLowerCase()}-ops-report.html"`)
    return c.html(reportToHtml(report))
  }
  return c.json(report)
})

api.get('/stream', (c) =>
  streamSSE(c, async (stream) => {
    let closed = false
    const send = (state: Awaited<ReturnType<typeof repo.getState>>) => {
      if (closed) return
      void stream.writeSSE({ data: JSON.stringify(state) })
    }
    const unsubscribe = subscribe(send)
    send(await repo.getState())
    c.req.raw.signal.addEventListener('abort', () => {
      closed = true
      unsubscribe()
    })
    while (!closed) {
      await stream.sleep(4000)
      if (!closed) send(await repo.getState())
    }
  }),
)

api.post('/tasks', async (c) => {
  const body = await readBody(c, taskCreate)
  return c.json(
    await push(
      await repo.addTask({
        ...body,
        id: body.id || uid('t'),
        createdAt: body.createdAt || new Date().toISOString(),
      }),
    ),
  )
})

api.patch('/task', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Task id is required')
  const patch = await readBody(c, taskPatch)
  return c.json(await push(await repo.updateTask(id, patch)))
})

api.patch('/tasks/:id', async (c) => {
  const patch = await readBody(c, taskPatch)
  return c.json(await push(await repo.updateTask(c.req.param('id'), patch)))
})

api.post('/meetings', async (c) => {
  const body = await readBody(c, meetingCreate)
  return c.json(
    await push(
      await repo.addMeeting({
        ...body,
        id: body.id || uid('mtg'),
      }),
    ),
  )
})

api.patch('/meeting', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Meeting id is required')
  const patch = await readBody(c, meetingPatch)
  return c.json(await push(await repo.updateMeeting(id, patch)))
})

api.patch('/meetings/:id', async (c) => {
  const patch = await readBody(c, meetingPatch)
  return c.json(await push(await repo.updateMeeting(c.req.param('id'), patch)))
})

api.post('/activities', async (c) => {
  const body = await readBody(c, activityCreate)
  return c.json(
    await push(
      await repo.addActivity({
        ...body,
        id: body.id || uid('act'),
        kindOther: body.kind === 'other' ? body.kindOther : '',
        facility: body.facility || undefined,
      }),
    ),
  )
})

api.patch('/activity', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Activity id is required')
  const patch = await readBody(c, activityPatch)
  return c.json(await push(await repo.updateActivity(id, patch)))
})

api.post('/actions', async (c) => {
  const body = await readBody(c, actionCreate)
  const { assignedBy, ...item } = body
  return c.json(
    await push(
      await repo.addActionItem(
        {
          ...item,
          id: item.id || uid('a'),
        },
        assignedBy,
      ),
    ),
  )
})

api.post('/convert', async (c) => {
  const body = await readBody(
    c,
    z.object({
      actionId: z.string().min(1),
      assignedBy: z.string().min(1).optional().default('m1'),
    }),
  )
  return c.json(await push(await repo.convertAction(body.actionId, body.assignedBy || 'm1')))
})

api.post('/actions/:id/convert', async (c) => {
  const body = await readBody(c, convertBody).catch(() => ({ assignedBy: 'm1' }))
  return c.json(await push(await repo.convertAction(c.req.param('id'), body.assignedBy || 'm1')))
})

api.patch('/action', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Action id is required')
  const patch = await readBody(c, actionPatch)
  return c.json(await push(await repo.updateActionItem(id, patch)))
})

api.patch('/actions/:id', async (c) => {
  const patch = await readBody(c, actionPatch)
  return c.json(await push(await repo.updateActionItem(c.req.param('id'), patch)))
})

api.post('/hub-log', async (c) => {
  const body = await readBody(c, hubLogCreate)
  const status =
    body.status ??
    (body.kind === 'extract_restored'
      ? 'completed'
      : body.kind === 'extract_failed' || body.kind === 'late_reporting'
        ? 'overdue'
        : 'open')
  return c.json(
    await push(
      await repo.addHubLog({
        ...body,
        status,
        id: body.id || uid('log'),
        at: body.at || new Date().toISOString(),
      }),
    ),
  )
})

api.patch('/log', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Hub log id is required')
  const patch = await readBody(c, hubLogPatch)
  return c.json(await push(await repo.updateHubLog(id, patch)))
})

api.delete('/task', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Task id is required')
  return c.json(await push(await repo.removeTask(id)))
})

api.delete('/meeting', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Meeting id is required')
  return c.json(await push(await repo.removeMeeting(id)))
})

api.delete('/activity', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Activity id is required')
  return c.json(await push(await repo.removeActivity(id)))
})

api.delete('/action', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Action id is required')
  return c.json(await push(await repo.removeActionItem(id)))
})

api.delete('/log', async (c) => {
  const id = c.req.query('id')
  if (!id) throw new HttpError(400, 'Hub log id is required')
  return c.json(await push(await repo.removeHubLog(id)))
})

api.post('/restore', async (c) => {
  const body = await readBody(c, restoreBody)
  return c.json(await push(await repo.restoreState(body)))
})

api.post('/reset', async (c) => c.json(await push(await repo.resetState())))

api.get('/visitors/summary', async (c) => c.json(await visitors.getVisitorSummary()))

api.get('/visitors', async (c) => c.json(await visitors.listVisitorRegister()))

api.post('/visitors/sync', async (c) => c.json(await visitors.syncVisitorsFromGoogleSheets()))

api.post('/visitors/walk-in', async (c) => {
  const body = await readBody(c, visitorWalkInCreate)
  return c.json(await visitors.registerWalkIn(body), 201)
})

api.post('/visitors/:id/check-in', async (c) =>
  c.json(await visitors.checkInVisit(c.req.param('id'))),
)

api.post('/visitors/:id/check-out', async (c) =>
  c.json(await visitors.checkOutVisit(c.req.param('id'))),
)

api.get('/team-notifications', async (c) => {
  assertVisitorOperatorAccess(c.req.header('x-operator-code') ?? '')
  return c.json(await notifications.listNotifications())
})
api.patch('/team-notifications/:id', async (c) => {
  assertVisitorOperatorAccess(c.req.header('x-operator-code') ?? '')
  const body = await readBody(c, z.object({
    email: z.union([z.string().trim().email().max(254), z.literal('')]),
    enabled: z.boolean(),
  }))
  return c.json(await notifications.saveNotification(c.req.param('id'), body.email, body.enabled))
})

api.post('/team-notifications/cycles/:generation/control', async c => {
  assertVisitorOperatorAccess(c.req.header('x-operator-code') ?? '')
  const generation = c.req.param('generation')
  if (!/^[1-9][0-9]{0,17}$/.test(generation)) throw new HttpError(400,'Invalid generation')
  const body = await readBody(c,z.object({action:z.enum(['pause','resume','send_now'])}))
  return c.json(await notifications.controlReminder(generation,body.action))
})

api.get('/notification-ack', (c) => {
  c.header('Referrer-Policy', 'no-referrer')
  c.header('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
  return c.html(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NHIH Receipt Confirmation</title><body style="font:17px Arial;background:#edf4f0;color:#103c35;margin:0;padding:24px"><main style="max-width:480px;margin:40px auto;background:white;padding:24px;border-radius:12px"><small>MINISTRY OF HEALTH | SIERRA LEONE</small><h1>National Health Information Hub</h1><h2>Acknowledge receipt</h2><p>Confirm that you received your operational briefing. This does not complete any assignment.</p><button id="confirm" style="background:#103c35;color:white;padding:14px;border:0;border-radius:6px">Confirm receipt</button><p id="result" role="status"></p></main><script>const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);const button=document.getElementById('confirm');const result=document.getElementById('result');button.onclick=async()=>{button.disabled=true;try{const r=await fetch('/api/notification-ack',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});result.textContent=r.ok?'Thank you. Your acknowledgement has been recorded.':r.status===404?'This link is invalid or expired.':'Unable to confirm. Please try again.';if(!r.ok&&r.status!==404)button.disabled=false;}catch{result.textContent='Connection failed. Please try again.';button.disabled=false;}};</script></body></html>`)
})
api.post('/notification-ack', async (c) => {
  const body = await readBody(c, z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/)}))
  if (!await notifications.acknowledgeNotification(body.token)) throw new HttpError(404,'Invalid or expired link')
  return c.json({ok:true})
})


// Preview only: never enable before isolated security tests.
function staffPageHeaders(c: Context, googleEnabled = false) {
  c.header('Referrer-Policy','no-referrer')
  const googleScripts = googleEnabled ? ' https://accounts.google.com https://apis.google.com https://www.gstatic.com' : ''
  const googleConnections = googleEnabled ? ' https://accounts.google.com https://gmail.googleapis.com https://www.googleapis.com' : ''
  const googleFrames = googleEnabled ? 'https://accounts.google.com https://docs.google.com https://drive.google.com' : "'none'"
  const googleStyles = googleEnabled ? ' https://accounts.google.com' : ''
  c.header('Content-Security-Policy', `default-src 'none'; script-src 'unsafe-inline'${googleScripts}; style-src 'unsafe-inline'${googleStyles}; connect-src 'self'${googleConnections}; frame-src ${googleFrames}; img-src 'self' data: blob:; media-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`)
}
for (const [path,activate] of [['/account/activation',true],['/account/sign-in',false]] as const) {
  api.get(path,c=>{
    staffPageHeaders(c)
    return c.html(accountPage(activate))
  })
}
api.get('/staff/workspace',async c => {
  staffPageHeaders(c)
  try {
    await accounts.identity(getCookie(c,'nhih_session') ?? '')
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) return c.redirect('/api/account/sign-in')
    throw error
  }
  const googleConfig = {
    clientId: process.env.NHIH_GOOGLE_CLIENT_ID || '',
    pickerKey: process.env.NHIH_GOOGLE_PICKER_KEY || '',
    projectNumber: process.env.NHIH_GOOGLE_PROJECT_NUMBER || '',
  }
  staffPageHeaders(c, Boolean(googleConfig.clientId))
  return c.html(accountPage(false,true,googleConfig))
})
export const loginRateLimiter = new LoginRateLimiter()
api.post('/account/activate', async c => {
  const body=await readBody(c,z.object({
    token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    username:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,99}$/),
    password:z.string().min(12).max(1024)
  }).strict())
  return c.json(await activation.activate(body.token,body.username,body.password))
})
api.post('/account/login',async c=>{
  const body=await readBody(c,z.object({username:z.string().trim().min(3).max(254),password:z.string().min(1).max(1024)}).strict())
  const clientIp = extractClientIp(c)
  const attempt = loginRateLimiter.beginAttempt(clientIp, body.username)
  if (!attempt.allowed) {
    if (attempt.retryAfterSeconds > 0) c.header('Retry-After', String(attempt.retryAfterSeconds))
    throw new HttpError(429, 'Try again later')
  }
  let token: string
  try {
    token = await accounts.login(body.username, body.password)
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401) {
      loginRateLimiter.rollbackAttempt(clientIp, body.username)
    }
    throw error
  }
  loginRateLimiter.recordSuccess(clientIp, body.username)
  setCookie(c,'nhih_session',token,{httpOnly:true,secure:true,sameSite:'Strict',path:'/',maxAge:28800})
  return c.json(await accounts.identity(token))
})
api.get('/account/me',async c=>c.json(await accounts.identity(getCookie(c,'nhih_session')??'')))
registerTeamWorkspace(api)
registerPersonalFiles(api)
registerLiveRoom(api)
registerDirectCalls(api)

async function invitationAdmin(token: string) {
  const actor = await accounts.identity(token)
  if (!actor.roles.includes('super_admin')) throw new HttpError(403, 'Administrator access required')
  return actor
}

api.get('/account/invitations', async c => {
  await invitationAdmin(getCookie(c, 'nhih_session') ?? '')
  const staff = await getPostgresPool().query(`
    SELECT p.member_id, p.full_name, p.job_title
    FROM staff_profiles p
    WHERE p.active AND NOT EXISTS (SELECT 1 FROM auth_accounts a WHERE a.member_id = p.member_id)
    ORDER BY p.full_name, p.member_id
  `)
  return c.json(staff.rows)
})

api.post('/account/invitations', async c => {
  const actor = await invitationAdmin(getCookie(c, 'nhih_session') ?? '')
  const input = await readBody(c, z.object({
    memberId: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(254),
    group: z.string().trim().min(1).max(100),
    emailInvitation: z.boolean().optional(),
  }).strict())
  const token = newSessionToken()
  const db = await getPostgresPool().connect()
  let expiresAt: Date
  try {
    await db.query('BEGIN')
    const profile = await db.query('SELECT member_id FROM staff_profiles WHERE member_id=$1 AND active FOR UPDATE', [input.memberId])
    if (!profile.rowCount) throw new HttpError(404, 'Active staff profile required')
    const existing = await db.query('SELECT id FROM auth_accounts WHERE member_id=$1', [input.memberId])
    if (existing.rowCount) throw new HttpError(409, 'This staff member already has an account')
    await db.query('INSERT INTO auth_groups (id,name) VALUES (gen_random_uuid(),$1) ON CONFLICT DO NOTHING', [input.group])
    await db.query(`
      UPDATE auth_invitations SET revoked_at=now()
      WHERE member_id=$1 AND consumed_at IS NULL AND revoked_at IS NULL
    `, [input.memberId])
    const result = await db.query(`
      INSERT INTO auth_invitations (id,member_id,email,token_hash,roles,group_id,created_by,expires_at)
      SELECT gen_random_uuid(),$1,$2,$3,ARRAY['staff'],id,$4,now()+interval '48 hours'
      FROM auth_groups WHERE lower(name)=lower($5)
      RETURNING id,expires_at
    `, [input.memberId, input.email, sessionTokenHash(token), actor.id, input.group])
    const invitation = result.rows[0]
    await db.query(`
      INSERT INTO auth_audit (actor_id,action,target_type,target_id)
      VALUES ($1,'staff_invite','invitation',$2)
    `, [actor.id, invitation.id])
    await db.query('COMMIT')
    expiresAt = invitation.expires_at
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally {
    db.release()
  }
  const path = '/api/account/activation#' + token
  let emailSubmitted = false
  if (input.emailInvitation) {
    try {
      emailSubmitted = await sendInvitationEmail(input.email, path, expiresAt)
    } catch {
      // Preserve the committed invitation and let the administrator copy its link.
    }
  }
  return c.json({ path, expiresAt, emailSubmitted }, 201)
})

api.post('/account/logout',async c=>{
  await accounts.logout(getCookie(c,'nhih_session')??'')
  deleteCookie(c,'nhih_session',{path:'/',secure:true})
  return c.json({ok:true})
})
registerStaffAnnouncements(api)
registerStaffOnboarding(api)
registerHubFeed(api)
registerStaffAccountProfile(api, refreshStaffRoster)
api.get('/connect/overview',async c=>c.json(await chat.overview(getCookie(c,'nhih_session')??'')))
api.get('/connect/directory',async c=>c.json(await chat.directory(getCookie(c,'nhih_session')??'')))
const chatMessageId=z.string().regex(/^[1-9][0-9]{0,17}$/)
const chatMessageIds=z.array(chatMessageId).min(1).max(50)
api.post('/connect/message-actions/delete',async c=>{
  const {ids}=await readBody(c,z.object({ids:chatMessageIds}).strict())
  await chat.deleteForSelf(getCookie(c,'nhih_session')??'',ids)
  return c.json({ok:true})
})
api.post('/connect/message-actions/forward',async c=>{
  const {peer,ids}=await readBody(c,z.object({peer:z.string().uuid(),ids:chatMessageIds}).strict())
  await chat.forward(getCookie(c,'nhih_session')??'',peer,ids)
  return c.json({ok:true})
})
api.post('/connect/message-actions/react',async c=>{
  const {id,emoji}=await readBody(c,z.object({id:chatMessageId,emoji:z.enum(['👍','❤️','😂','😮','😢','🙏']).nullable()}).strict())
  await chat.react(getCookie(c,'nhih_session')??'',id,emoji)
  return c.json({ok:true})
})
api.get('/connect/messages/:peer',async c=>c.json(await chat.history(getCookie(c,'nhih_session')??'',c.req.param('peer'),c.req.query('before'))))
api.post('/connect/messages/:peer',async c=>{
  const body=await readBody(c,z.object({body:z.string().trim().min(1).max(4000),replyTo:chatMessageId.optional()}).strict())
  return c.json(await chat.send(getCookie(c,'nhih_session')??'',c.req.param('peer'),body.body,body.replyTo),201)
})
api.post('/connect/messages/:peer/attachments',bodyLimit({
  maxSize:chat.maxAttachmentBytes + 65536,
  onError:c=>c.json({error:'Attachments can total up to 15 MB per message'},413),
}),async c=>{
  const token = getCookie(c,'nhih_session') ?? ''
  await chat.requireAccount(token)
  const form = await c.req.formData().catch(() => null)
  if (!form) throw new HttpError(400,'Choose attachments to send')
  const parsed = z.object({body:z.string().trim().max(4000),replyTo:chatMessageId.optional()})
    .safeParse({body:form.get('body') ?? '',replyTo:form.get('replyTo') ?? undefined})
  if (!parsed.success) throw new HttpError(400,'Invalid message')
  const attachments = await chat.readAttachments(form.getAll('file'))
  return c.json(await chat.send(token,c.req.param('peer'),parsed.data.body,parsed.data.replyTo,attachments),201)
})

api.get('/connect/attachments/:peer',async c=>c.json(await chat.conversationAttachments(
  getCookie(c,'nhih_session') ?? '',c.req.param('peer'))))

api.get('/connect/attachments/:message/:upload',async c=>{
  const message = chatMessageId.safeParse(c.req.param('message'))
  const upload = z.string().uuid().safeParse(c.req.param('upload'))
  if (!message.success || !upload.success) throw new HttpError(404,'Attachment unavailable')
  const file = await chat.downloadAttachment(getCookie(c,'nhih_session') ?? '',message.data,upload.data)
  const filename = encodeURIComponent(file.name).replace(/['()*]/g,char=>'%' + char.charCodeAt(0).toString(16))
  const inline = c.req.query('view') === 'inline'
  const type = inline ? chat.attachmentMediaType(file) : null
  if (inline && !type) throw new HttpError(404,'Preview unavailable')
  const headers = new Headers({
    'Content-Type':type ?? 'application/octet-stream',
    'Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''" + filename,
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; sandbox",
  })
  const length = file.content.length
  if (type) {
    headers.set('Accept-Ranges','bytes')
    const range = c.req.header('range')
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      const start = match?.[1] ? Number(match[1]) : Math.max(0,length-Number(match?.[2]))
      const end = match?.[1] && match[2] ? Math.min(length-1,Number(match[2])) : length-1
      if (!match || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start>end || start>=length) {
        headers.set('Content-Range','bytes */'+length)
        return new Response(null,{status:416,headers})
      }
      headers.set('Content-Range','bytes '+start+'-'+end+'/'+length)
      headers.set('Content-Length',String(end-start+1))
      return new Response(new Uint8Array(file.content.subarray(start,end+1)),{status:206,headers})
    }
  }
  headers.set('Content-Length',String(length))
  return new Response(new Uint8Array(file.content),{headers})
})

api.post('/connect/read/:peer',async c=>{
  const body=await readBody(c,z.object({through:z.string().regex(/^[1-9][0-9]{0,17}$/)}).strict())
  await chat.markRead(getCookie(c,'nhih_session')??'',c.req.param('peer'),body.through)
  return c.json({ok:true})
})

export const app = new Hono()
registerStaffVerification(app)

// Standalone visitor intake. Never mount the staff SPA or return register data here.
const passes = new Map<string, number>()
const arrivals: number[] = []
const arrivalFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Africa/Freetown', day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'
})
function visitorPage(c: Context, title: string, body: string, nonce = crypto.randomUUID()) {
  c.header('Cache-Control','no-store')
  c.header('Content-Security-Policy',`default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`)
  // Keep the same-origin form POST Origin intact without leaking referrers cross-origin.
  c.header('Referrer-Policy','same-origin')
  c.header('X-Robots-Tag','noindex, nofollow')
  return c.html(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NHIH · Visitor check-in</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eef5f6;color:#16344c;font:17px/1.5 system-ui;padding:3vh 14px}
main{max-width:460px;margin:auto;background:white;border-radius:20px;overflow:hidden;box-shadow:0 12px 40px #11355214}
header{padding:22px 24px;color:white;background:#123750;border-bottom:5px solid #16ac91;font-size:14px}
b{display:block;font-size:23px;letter-spacing:3px}section{padding:24px}h1{font-size:28px;margin:0 0 10px}
label,button{display:block;margin-top:14px;font-weight:600}input,button{width:100%;font-size:17px;border:1px solid #9badb8;border-radius:10px;padding:14px}input{margin-top:6px}button{background:#00695d;color:white;border:0;cursor:pointer}small{display:block;margin-top:6px;color:#526576}a{color:#00695d}.clock{background:#eef7f6;border-radius:10px;padding:12px;margin-top:16px;font-size:15px}.clock strong{display:block;color:#00695d;font-size:18px}</style>
<main><header><b>NHIH</b>National Health Information Hub</header><section><h1>${title}</h1>${body}</section></main></html>`)
}
app.get('/check-in', c => {
  const now = Date.now()
  for (const [key, expiry] of passes) if (expiry <= now) passes.delete(key)
  if (passes.size >= 3000) return c.text('Please check in at reception.',429)
  const ticket = crypto.randomUUID()
  const nonce = crypto.randomUUID()
  passes.set(ticket, now + 1800000)
  return visitorPage(c,'Visitor check-in',`Please enter your details on arrival.
<form method="post" action="/check-in"><input type="hidden" name="ticket" value="${ticket}">
<label>Full name<input required name="fullName" autocomplete="name" maxlength="100"></label>
<label>Organisation or unit<input required name="organization" autocomplete="organization" maxlength="120"></label>
<small>Visiting independently? Enter “Personal”. </small>
<label>Purpose of visit<input required name="purpose" maxlength="160" placeholder="e.g. EMR planning meeting"></label>
<small>Keep it brief. Leave out personal or patient details.</small>
<div class="clock">Check-in time · Freetown<strong id="clock">${arrivalFormat.format(now)}</strong>Recorded when you tap Check in.</div>
<script nonce="${nonce}">
const start = Date.now()
const format = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Freetown',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
setInterval(() => {document.getElementById('clock').textContent = format.format(${now} + (Date.now() - start))},1000)
</script>
<button type="submit">Check in</button></form>`,nonce)
})
app.post('/check-in', bodyLimit({ maxSize: 4096 }), async c => {
  const origin = c.req.header('Origin')
  // Tailscale Funnel can terminate HTTPS before forwarding to the local API.
  // Trust the exact public visitor origin, not arbitrary forwarded host headers.
  const allowedOrigin = !origin || origin === 'https://nhih-ops.tailecbac3.ts.net' ||
    new URL(c.req.url).host === origin.replace(/^https?:\/\//,'')
  if (!allowedOrigin ||
      !c.req.header('Content-Type')?.startsWith('application/x-www-form-urlencoded')) return c.text('Invalid request',403)
  const field = z.string().trim().min(1).regex(/^[^=+@<>\x00-\x1f-][^<>\x00-\x1f]*$/)
  const result = z.object({ticket:z.string().uuid(),fullName:field.max(100),organization:field.max(120),purpose:field.max(160)}).strict().safeParse(await c.req.parseBody())
  if (!result.success) { c.status(400); return visitorPage(c,'Check your details','Please go back and enter your name, organisation and purpose of visit without special symbols at the start.') }
  const {ticket, fullName, organization, purpose} = result.data
  const now = Date.now()
  if ((passes.get(ticket) ?? 0) <= now) { c.status(409); return visitorPage(c,'Check-in link used or expired','If you have already checked in, no further action is needed. Otherwise, <a href="/check-in">start again</a>.') }
  passes.delete(ticket)
  while (arrivals.length && arrivals[0] <= now - 60000) arrivals.shift()
  if (arrivals.length >= 60) return c.text('Please check in at reception.',429)
  arrivals.push(now)
  try {
    const {visit} = await visitors.registerWalkIn({fullName,organization,purpose,checkInNow:true})
    const stamp = arrivalFormat.format(new Date(visit.checkedInAt ?? visit.registeredAt))
    return visitorPage(c,'You’re checked in',`<div class="clock">Check-in time · Freetown<strong>${stamp}</strong></div><p>Please let reception know when you leave.</p>`)
  } catch {
    c.status(503)
    return visitorPage(c,'Unable to confirm check-in','Please ask reception to check your registration.')
  }
})

app.route('/api', api)
app.route('/', api)
