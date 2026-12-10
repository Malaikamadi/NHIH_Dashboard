import type { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'
import { iceServers } from './live-room'

let schema: Promise<unknown> | undefined
async function callDb() {
  const db = getPostgresPool()
  schema ??= db.query(`
    SELECT pg_advisory_xact_lock(hashtext('nhih-direct-call-schema'));
    CREATE TABLE IF NOT EXISTS staff_direct_calls (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      caller uuid NOT NULL REFERENCES auth_accounts(id),
      recipient uuid NOT NULL REFERENCES auth_accounts(id),
      offer text,
      answer text,
      state text NOT NULL DEFAULT 'ringing' CHECK (state IN ('ringing','active','declined','ended','missed')),
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL DEFAULT now()+interval '45 seconds'
    );
    CREATE INDEX IF NOT EXISTS staff_direct_calls_caller ON staff_direct_calls(caller,created_at DESC);
    CREATE INDEX IF NOT EXISTS staff_direct_calls_recipient ON staff_direct_calls(recipient,created_at DESC);
  `).catch(error => { schema = undefined; throw error })
  await schema
  return db
}
const description = z.string().min(1).max(48000)
const start = z.object({peer:z.uuid(),offer:description})
const action = z.discriminatedUnion('action',[
  z.object({action:z.literal('accept'),answer:description}),
  z.object({action:z.literal('decline')}),
  z.object({action:z.literal('end')}),
])
function callAllowed(account: string) {
  return process.env.NHIH_DIRECT_CALLS === '1' &&
    (process.env.NHIH_DIRECT_CALL_PILOT_ACCOUNTS || '').split(',').some(id => id.trim().toLowerCase() === account)
}

const liveState = "state IN ('ringing','active') AND expires_at>now()"

export function registerDirectCalls(api: Hono) {
  api.get('/account/direct-calls/config', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    c.header('Cache-Control','private, no-store')
    const enabled = callAllowed(actor.id)
    return c.json({enabled,iceServers:enabled ? iceServers() : []})
  })
  api.use('/account/direct-calls/*', async (c,next) => {
    c.header('Cache-Control','private, no-store')
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    if (!callAllowed(actor.id)) throw new HttpError(404,'Direct calling is unavailable.')
    await next()
  })
  api.get('/account/direct-calls/inbox', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const db = await callDb()
    await db.query(`UPDATE staff_direct_calls SET state=CASE WHEN state='ringing' THEN 'missed' ELSE 'ended' END,
      offer=NULL,answer=NULL WHERE (caller=$1 OR recipient=$1) AND state IN ('ringing','active') AND expires_at<=now()`,[actor.id])
    const {rows} = await db.query(`SELECT d.id,d.caller,d.recipient,d.state,d.created_at,d.expires_at,
      p.full_name AS peer_name
      FROM staff_direct_calls d JOIN auth_accounts a ON a.id=CASE WHEN d.caller=$1 THEN d.recipient ELSE d.caller END
      JOIN staff_profiles p ON p.member_id=a.member_id WHERE d.caller=$1 OR d.recipient=$1
      ORDER BY d.created_at DESC LIMIT 12`,[actor.id])
    return c.json(rows)
  })
  api.post('/account/direct-calls/start', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const input = start.safeParse(await c.req.json().catch(() => null))
    if (!input.success || input.data.peer===actor.id) throw new HttpError(400,'Choose another staff member.')
    const {peer,offer} = input.data
    if (!callAllowed(peer)) throw new HttpError(403,'This colleague is outside the voice-call pilot.')
    const db = await (await callDb()).connect()
    try {
      await db.query('BEGIN')
      const accounts = await db.query(`SELECT a.id FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
        WHERE a.id IN ($1,$2) AND a.enabled AND p.active ORDER BY a.id FOR UPDATE OF a`,[actor.id,peer])
      if (accounts.rowCount!==2) throw new HttpError(404,'This staff account is unavailable.')
      const busy = await db.query(`SELECT id FROM staff_direct_calls WHERE ${liveState}
        AND (caller IN ($1,$2) OR recipient IN ($1,$2)) LIMIT 1`,[actor.id,peer])
      if (busy.rowCount) throw new HttpError(409,'A call is already in progress.')
      const {rows} = await db.query('INSERT INTO staff_direct_calls(caller,recipient,offer) VALUES($1,$2,$3) RETURNING id',[actor.id,peer,offer])
      await db.query('COMMIT')
      return c.json(rows[0],201)
    } catch (error) {
      await db.query('ROLLBACK')
      throw error
    } finally { db.release() }
  })
  api.get('/account/direct-calls/session/:id', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const id = z.uuid().safeParse(c.req.param('id'))
    if (!id.success) throw new HttpError(404,'Call not found.')
    const db = await callDb()
    const {rows} = await db.query(`SELECT id,caller,recipient,state,
      CASE WHEN recipient=$1 AND ${liveState} THEN offer END AS offer,
      CASE WHEN caller=$1 AND ${liveState} THEN answer END AS answer
      FROM staff_direct_calls WHERE id=$2 AND (caller=$1 OR recipient=$1)`,[actor.id,id.data])
    if (!rows[0]) throw new HttpError(404,'Call not found.')
    return c.json(rows[0])
  })
  api.post('/account/direct-calls/session/:id', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const id = z.uuid().safeParse(c.req.param('id'))
    const input = action.safeParse(await c.req.json().catch(() => null))
    if (!id.success || !input.success) throw new HttpError(400,'Invalid call action.')
    const db = await callDb()
    const next = input.data
    const query = next.action==='accept'
      ? db.query(`UPDATE staff_direct_calls SET state='active',answer=$3,expires_at=now()+interval '2 hours'
        WHERE id=$2 AND recipient=$1 AND state='ringing' AND expires_at>now()`,[actor.id,id.data,next.answer])
      : db.query(`UPDATE staff_direct_calls SET state=$3,offer=NULL,answer=NULL
        WHERE id=$2 AND ${liveState} AND (recipient=$1 OR ($3='ended' AND caller=$1))
        AND ($3='ended' OR state='ringing')`,[actor.id,id.data,next.action==='decline'?'declined':'ended'])
    if (!(await query).rowCount) throw new HttpError(409,'This call is no longer available.')
    return c.json({ok:true})
  })
}
