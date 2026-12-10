import type { Hono, Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { getCookie } from 'hono/cookie'
import { randomBytes, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { identity } from './account-auth'
import { getPostgresPool } from './postgres'
import { HttpError } from './errors'

const pageInput = z.object({ document: z.string().uuid(), page: z.number().int().min(1) })
const lobby = '/account/live'
const prefix = lobby + '/session/:session'
const codeInput = z.string().trim().toUpperCase().regex(/^[A-F0-9]{12}$/)
let sessionsReady: Promise<void> | undefined

function ensureSessions() {
  sessionsReady ??= (async () => {
    const db = getPostgresPool()
    const result = await db.query(`SELECT EXISTS (
      SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('live_rooms') AND attname='ended_at' AND NOT attisdropped
    ) AND NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('live_rooms') AND contype='p'
    ) AS ready`)
    if (!result.rows[0].ready) {
      const sql = await readFile(resolve('db/live-sessions.sql'),'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-live-sessions-schema'));" + sql)
    }
    const access = await db.query("SELECT to_regclass('live_invitations') IS NOT NULL AS ready")
    if (!access.rows[0].ready) {
      const sql = await readFile(resolve('db/live-staff-access.sql'),'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-live-staff-access-schema'));" + sql)
    }
    const visits = await db.query("SELECT to_regclass('live_session_visits') IS NOT NULL AS ready")
    if (!visits.rows[0].ready) {
      const sql = await readFile(resolve('db/live-session-visits.sql'),'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-live-session-visits-schema'));" + sql)
    }
    const screen = await db.query(`SELECT EXISTS(
      SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('live_rooms') AND attname='screen_sharing' AND NOT attisdropped
    ) AS ready`)
    if (!screen.rows[0].ready) {
      const sql = await readFile(resolve('db/live-screen-share.sql'),'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-live-screen-share'));" + sql)
    }
  })().catch(error => { sessionsReady = undefined; throw error })
  return sessionsReady
}

const audioSignal = z.object({
  peer: z.string().uuid(),
  connection: z.string().uuid(),
  type: z.enum(['offer', 'answer']),
  sdp: z.string().min(1).max(24000),
})
type AudioSignal = z.infer<typeof audioSignal> & { sender: string; expires: number }
const audioSignals = new Map<string, Map<string, AudioSignal>>()

function roomSignals(room: string) {
  const now = Date.now()
  for (const [id, signals] of audioSignals) {
    for (const [key, signal] of signals) {
      if (signal.expires <= now) signals.delete(key)
    }
    if (!signals.size) audioSignals.delete(id)
  }
  return audioSignals.get(room) ?? new Map<string, AudioSignal>()
}

function iceServers() {
  const configured = process.env.NHIH_LIVE_ROOM_ICE_SERVERS
  if (configured) {
    try {
      const servers = z.array(z.object({
        urls: z.union([z.string(), z.array(z.string())]),
        username: z.string().optional(),
        credential: z.string().optional(),
      })).max(8).parse(JSON.parse(configured))
      return servers
    } catch {
      // An invalid override should not take down the presentation room.
    }
  }
  return [{ urls: 'stun:stun.l.google.com:19302' }]
}

const run = promisify(execFile)
let renderingPdf = false

export async function renderFile(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer())
  const mime = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
    : bytes.subarray(0, 3).equals(Buffer.from([255,216,255])) ? 'image/jpeg'
    : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP' ? 'image/webp' : null
  if (mime) return [{ mime, bytes }]
  if (bytes.toString('ascii',0,5) !== '%PDF-') throw new HttpError(400, 'Choose a PDF, PNG, JPEG or WebP file')
  if (renderingPdf) throw new HttpError(429, 'Another PDF is being prepared. Try again shortly.')
  renderingPdf = true
  let directory: string | undefined
  try {
    directory = await mkdtemp(join(tmpdir(), 'nhih-pdf-'))
    const source = join(directory, 'upload.pdf')
    await writeFile(source, bytes)
    await run('pdftoppm', ['-l','41','-scale-to','1400','-jpeg',source,join(directory,'page')], { timeout: 30000 })
    const files = (await readdir(directory)).filter(name => /^page-[0-9]+[.]jpg$/.test(name))
      .sort((a,b) => a.localeCompare(b, 'en', { numeric: true }))
    if (!files.length || files.length > 40) throw new HttpError(400, 'Choose a PDF with up to 40 pages')
    const pages = await Promise.all(files.map(async name => ({mime:'image/jpeg', bytes:await readFile(join(directory!, name))})))
    if (pages.reduce((total, page) => total + page.bytes.length, 0) > 15 * 1024 * 1024) {
      throw new HttpError(400, 'The rendered PDF is too large')
    }
    return pages
  } catch (error) {
    if (error instanceof HttpError) throw error
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new HttpError(503, 'PDF rendering is unavailable on this server')
    throw new HttpError(400, 'Could not render the PDF')
  } finally {
    renderingPdf = false
    if (directory) await rm(directory, {recursive:true, force:true})
  }
}

export function registerLiveRoom(api: Hono) {
  async function staffAccess(c: Context) {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    await ensureSessions()
    return { db:getPostgresPool(), actor:actor.id, canModerate:actor.roles.includes('operations_manager') }
  }

  async function access(c: Context) {
    const {db,actor,canModerate} = await staffAccess(c)
    const room = z.string().uuid().safeParse(c.req.param('session'))
    if (!room.success) throw new HttpError(404,'Session unavailable')
    const result = await db.query(`SELECT 1 FROM live_rooms
      WHERE id=$1 AND started_at IS NOT NULL AND ended_at IS NULL`,[room.data])
    if (!result.rowCount) throw new HttpError(409,'This session has not started or has ended')
    return {db,room:room.data,actor,canModerate}
  }

  api.use(lobby + '/*', async (c,next) => { c.header('Cache-Control','private, no-store'); await next() })

  api.get(lobby + '/sessions', async c => {
    const {db,actor,canModerate} = await staffAccess(c)
    const result = await db.query(`SELECT r.id,r.session_name,r.scheduled_for,r.started_at,r.host_id=$1 AS host,
      CASE WHEN r.host_id=$1 THEN r.join_code END AS code,p.full_name AS host_name,
      access.invited,access.joined,visibility.can_join,
      ($2 OR r.host_id=$1) AND r.started_at IS NOT NULL AS can_end,
      $2::boolean AS can_end_all,
      (SELECT count(*)::int FROM live_attendance a JOIN auth_accounts u ON u.id=a.account
        JOIN staff_profiles s ON s.member_id=u.member_id
        WHERE a.room=r.id AND a.seen>now()-interval '30 seconds' AND u.enabled AND s.active) AS participants
      FROM live_rooms r JOIN auth_accounts a ON a.id=r.host_id
      JOIN staff_profiles p ON p.member_id=a.member_id
      CROSS JOIN LATERAL (SELECT
        EXISTS(SELECT 1 FROM live_invitations i WHERE i.room=r.id AND i.recipient=$1) AS invited,
        EXISTS(SELECT 1 FROM live_session_visits v WHERE v.room=r.id AND v.account=$1) AS joined
      ) access
      CROSS JOIN LATERAL (SELECT r.listed OR r.host_id=$1 OR access.invited OR access.joined AS can_join) visibility
      WHERE r.ended_at IS NULL AND (visibility.can_join OR ($2 AND r.started_at IS NOT NULL))
      ORDER BY (r.started_at IS NULL),COALESCE(r.scheduled_for,r.started_at),r.id`,[actor,canModerate])
    return c.json(result.rows)
  })

  api.post(lobby + '/sessions/end-all', async c => {
    const {db,canModerate} = await staffAccess(c)
    if (!canModerate) throw new HttpError(403,'Operations Manager access required')
    const {rows} = await db.query(`UPDATE live_rooms SET ended_at=now()
      WHERE started_at IS NOT NULL AND ended_at IS NULL RETURNING id`)
    for (const room of rows) audioSignals.delete(room.id)
    return c.json({ended:rows.length})
  })

  api.get(lobby + '/history',async c => {
    const {db,actor}=await staffAccess(c)
    const {rows}=await db.query(`WITH visible AS (
      SELECT r.id,r.session_name,r.ended_at,r.started_at,p.full_name AS host_name
      FROM live_rooms r JOIN auth_accounts a ON a.id=r.host_id
      JOIN staff_profiles p ON p.member_id=a.member_id WHERE r.started_at IS NOT NULL
      AND (r.listed OR r.host_id=$1 OR EXISTS(SELECT 1 FROM live_invitations i WHERE i.room=r.id AND i.recipient=$1)
        OR EXISTS(SELECT 1 FROM live_session_visits v WHERE v.room=r.id AND v.account=$1))
    ) SELECT (SELECT count(*)::int FROM visible) AS total,
    COALESCE((SELECT json_agg(history ORDER BY history.started_at DESC,history.id) FROM (
      SELECT v.id,v.session_name,v.started_at,v.host_name,
        (SELECT count(*)::int FROM live_session_visits a WHERE a.room=v.id) AS participants
      FROM visible v WHERE v.ended_at IS NOT NULL ORDER BY v.started_at DESC,v.id LIMIT 30
    ) history),'[]'::json) AS recent`,[actor])
    return c.json(rows[0])
  })

  api.post(lobby + '/sessions', async c => {
    const {db,actor} = await staffAccess(c)
    const input = z.object({name:z.string().trim().min(1).max(100),listed:z.boolean(),
      scheduledFor:z.iso.datetime().nullable()}).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400,'Enter a session name and valid start time')
    const {name,listed,scheduledFor} = input.data
    if (scheduledFor && Date.parse(scheduledFor) <= Date.now()) throw new HttpError(400,'Choose a future time or start now')
    for (let attempt=0;attempt<3;attempt++) {
      const code = randomBytes(6).toString('hex').toUpperCase()
      const result = await db.query(`INSERT INTO live_rooms(presenter,host_id,session_name,listed,join_code,scheduled_for,started_at)
        VALUES($1,$1,$2,$3,$4,$5,CASE WHEN $5::timestamptz IS NULL THEN now() ELSE NULL END)
        ON CONFLICT(join_code) DO NOTHING RETURNING id,session_name,join_code AS code,started_at`,
        [actor,name,listed,code,scheduledFor])
      if (result.rows[0]) return c.json(result.rows[0],201)
    }
    throw new HttpError(503,'Could not generate a session code. Try again.')
  })

  api.post(lobby + '/code', async c => {
    const {db} = await staffAccess(c)
    const input = z.object({code:codeInput}).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400,'Enter the 12-character session code')
    const {rows:[session]} = await db.query(`SELECT id,started_at,scheduled_for FROM live_rooms
      WHERE join_code=$1 AND ended_at IS NULL`,[input.data.code])
    if (!session) throw new HttpError(404,'No session with that code')
    if (!session.started_at) throw new HttpError(409,'The host has not started this session yet')
    return c.json({id:session.id})
  })

  api.post(prefix + '/start', async c => {
    const {db,actor} = await staffAccess(c)
    const room = z.string().uuid().safeParse(c.req.param('session'))
    if (!room.success) throw new HttpError(404,'Session unavailable')
    const {rows:[started]} = await db.query(`UPDATE live_rooms SET started_at=COALESCE(started_at,now())
      WHERE id=$1 AND host_id=$2 AND ended_at IS NULL RETURNING id`,[room.data,actor])
    if (!started) throw new HttpError(403,'Only the host can start this session')
    return c.json(started)
  })

  api.post(prefix + '/end', async c => {
    const {db,actor,canModerate} = await staffAccess(c)
    const room = z.string().uuid().safeParse(c.req.param('session'))
    if (!room.success) throw new HttpError(404,'Session unavailable')
    const {rows:[ended]} = await db.query(`UPDATE live_rooms SET ended_at=now()
      WHERE id=$1 AND ended_at IS NULL AND (host_id=$2 OR ($3 AND started_at IS NOT NULL))
      RETURNING id`,[room.data,actor,canModerate])
    if (!ended) throw new HttpError(403,'This session is unavailable or you do not have permission to end it')
    audioSignals.delete(room.data)
    return c.json(ended)
  })

  api.post(prefix + '/join', async c => {
    const {db,actor} = await staffAccess(c)
    const room = z.string().uuid().safeParse(c.req.param('session'))
    const input = z.object({code:codeInput.optional()}).safeParse(await c.req.json().catch(() => null))
    if (!room.success || !input.success) throw new HttpError(400,'Invalid session or code')
    const result = await db.query(`WITH admitted AS (
      INSERT INTO live_attendance(room,account) SELECT id,$2 FROM live_rooms r WHERE id=$1 AND (listed OR host_id=$2 OR join_code=$3 OR EXISTS(
        SELECT 1 FROM live_invitations i WHERE i.room=r.id AND i.recipient=$2) OR EXISTS(
        SELECT 1 FROM live_session_visits v WHERE v.room=r.id AND v.account=$2))
        AND started_at IS NOT NULL AND ended_at IS NULL
      ON CONFLICT(room,account) DO UPDATE SET seen=now() RETURNING room,account
      ), recorded AS (INSERT INTO live_session_visits SELECT room,account FROM admitted ON CONFLICT DO NOTHING)
      SELECT room FROM admitted`,
      [room.data,actor,input.data.code ?? null])
    if (!result.rowCount) throw new HttpError(404,'Session unavailable. Ask the host for a valid code.')
    return c.json({ok:true})
  })

  api.get(prefix + '/invitees', async c => {
    const {db,room,actor} = await access(c)
    const allowed = await db.query(`SELECT 1 FROM live_rooms r JOIN live_attendance a ON a.room=r.id
      WHERE r.id=$1 AND r.presenter=$2 AND r.ended_at IS NULL
      AND a.account=$2 AND a.seen>now()-interval '30 seconds'`,[room,actor])
    if (!allowed.rowCount) throw new HttpError(403,'Only the current presenter can invite staff')
    const staff = await db.query(`SELECT a.id,p.full_name,p.department FROM auth_accounts a
      JOIN staff_profiles p ON p.member_id=a.member_id WHERE a.enabled AND p.active AND a.id<>$2
      AND NOT EXISTS(SELECT 1 FROM live_invitations i WHERE i.room=$1 AND i.recipient=a.id)
      ORDER BY p.full_name,a.id`,[room,actor])
    return c.json(staff.rows)
  })

  api.post(prefix + '/invitees', async c => {
    const {db,room,actor} = await access(c)
    const body = z.object({account:z.string().uuid()}).safeParse(await c.req.json().catch(() => null))
    if (!body.success || body.data.account===actor) throw new HttpError(400,'Choose a staff member')
    const result = await db.query(`WITH eligible AS (
      SELECT r.id,a.id AS recipient FROM live_rooms r CROSS JOIN auth_accounts a
      JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE r.id=$1 AND r.presenter=$2 AND r.ended_at IS NULL AND a.id=$3 AND a.enabled AND p.active
      AND EXISTS (SELECT 1 FROM live_attendance v WHERE v.room=r.id AND v.account=$2 AND v.seen>now()-interval '30 seconds')
    ), added AS (
      INSERT INTO live_invitations(room,recipient,invited_by)
      SELECT id,recipient,$2 FROM eligible ON CONFLICT DO NOTHING
    ) SELECT id FROM eligible`,[room,actor,body.data.account])
    if (!result.rowCount) throw new HttpError(403,'Invitation unavailable. Check that you are presenting and the staff account is active.')
    return c.json({ok:true})
  })

  api.post(prefix + '/leave', async c => {
    const { db, room: roomId, actor } = await access(c)
    await db.query(`WITH departed AS (
      DELETE FROM live_attendance USING live_rooms r
      WHERE room=r.id AND r.id=$1 AND r.ended_at IS NULL AND account=$2 RETURNING room
    ) UPDATE live_rooms r SET screen_sharing=false
      FROM departed d WHERE r.id=d.room AND r.presenter=$2 AND r.screen_sharing`,[roomId, actor])
    return c.json({ ok: true })
  })

  api.post(prefix + '/state', async c => {
    const { db, room: roomId, actor, canModerate } = await access(c)
    const result = await db.query(`WITH presence AS (
      UPDATE live_attendance a SET seen=now() FROM live_rooms r
      WHERE a.room=r.id AND r.id=$1 AND r.ended_at IS NULL AND a.account=$2 RETURNING a.room
    ) SELECT r.id,r.session_name,r.host_id=$2 AS host,
      CASE WHEN r.host_id=$2 THEN r.join_code END AS code,
      r.document,r.page,r.reviewing,r.presenter,r.presenter=$2 AS controls,
      r.screen_sharing AND EXISTS(SELECT 1 FROM live_attendance a
        WHERE a.room=r.id AND a.account=r.presenter AND a.seen>now()-interval '30 seconds') AS screen_sharing,
      (SELECT max(page) FROM live_pages WHERE room=r.id AND document=r.document) AS pages,
      (SELECT name FROM live_pages WHERE room=r.id AND document=r.document AND page=r.page) AS name
    FROM live_rooms r JOIN presence p ON p.room=r.id`, [roomId, actor])
    const room = result.rows[0]
    if (!room) throw new HttpError(409, 'Join the session first')
    const [people, comments] = await Promise.all([
      db.query(`SELECT a.account,p.full_name FROM live_attendance a JOIN auth_accounts u ON u.id=a.account
        JOIN staff_profiles p ON p.member_id=u.member_id
        WHERE a.room=$1 AND a.seen>now()-interval '30 seconds' AND u.enabled AND p.active ORDER BY p.full_name`, [room.id]),
      db.query(`SELECT c.id,c.document,c.page,c.body,p.full_name,d.name FROM live_comments c
        JOIN auth_accounts u ON u.id=c.author JOIN staff_profiles p ON p.member_id=u.member_id
        JOIN live_pages d USING(room,document,page) WHERE c.room=$1 ORDER BY c.id DESC LIMIT 250`, [room.id]),
    ])
    const participants = new Set(people.rows.map(person => person.account))
    const signals = [...roomSignals(room.id).values()].filter(signal =>
      signal.peer === actor && participants.has(signal.sender)
      && (signal.type === 'offer' ? signal.sender === room.presenter : actor === room.presenter),
    ).map(({ sender, connection, type, sdp }) => ({ sender, connection, type, sdp }))
    return c.json({ ...room, can_end: room.host || canModerate, people: people.rows, comments: comments.rows, signals })

  })

  api.post(prefix+'/screen-share',async c=>{
    const {db,room,actor}=await access(c)
    const input=z.object({sharing:z.boolean()}).safeParse(await c.req.json().catch(()=>null))
    if(!input.success)throw new HttpError(400,'Invalid screen sharing status')
    const changed=await db.query(`UPDATE live_rooms r SET screen_sharing=$3
      WHERE r.id=$1 AND r.presenter=$2 AND r.ended_at IS NULL AND EXISTS (
        SELECT 1 FROM live_attendance a WHERE a.room=r.id AND a.account=$2 AND a.seen>now()-interval '30 seconds'
      )`,[room,actor,input.data.sharing])
    if(!changed.rowCount)throw new HttpError(403,'Only the presenter can share their screen')
    return c.json({ok:true})
  })

  api.get(prefix + '/audio-config', async c => {
    const {db,room,actor} = await access(c)
    const attendance = await db.query('SELECT 1 FROM live_attendance WHERE room=$1 AND account=$2',[room,actor])
    if (!attendance.rowCount) throw new HttpError(403,'Join the session first')
    c.header('Cache-Control', 'private, no-store')
    return c.json({ iceServers: iceServers() })
  })

  api.post(prefix + '/audio-signal', bodyLimit({ maxSize: 32 * 1024 }), async c => {
    const { db, room: roomId, actor } = await access(c)
    const input = audioSignal.safeParse(await c.req.json().catch(() => null))
    if (!input.success || input.data.peer === actor) throw new HttpError(400, 'Invalid audio signal')
    const { peer, connection, type, sdp } = input.data
    const { rows } = await db.query(`
      SELECT r.id,r.presenter FROM live_rooms r
      WHERE r.id=$1 AND r.ended_at IS NULL AND (
        SELECT count(*) FROM live_attendance a
        JOIN auth_accounts u ON u.id=a.account
        JOIN staff_profiles p ON p.member_id=u.member_id
        WHERE a.room=r.id AND a.account IN ($2,$3)
          AND a.seen>now()-interval '30 seconds' AND u.enabled AND p.active
      )=2`, [roomId, actor, peer])
    const room = rows[0]
    if (!room || room.presenter !== (type === 'offer' ? actor : peer)) {
      throw new HttpError(403, 'Join the session to connect to the presenter')
    }
    const signals = roomSignals(room.id)
    if (type === 'answer' && signals.get(peer + '/' + actor)?.connection !== connection) {
      throw new HttpError(409, 'The audio connection has changed')
    }
    signals.set(actor + '/' + peer, { sender: actor, peer, connection, type, sdp, expires: Date.now() + 45000 })
    audioSignals.set(room.id, signals)
    return c.json({ ok: true })
  })

  api.post(prefix + '/present', bodyLimit({maxSize: 11 * 1024 * 1024,
    onError: c => c.json({error:'Choose a file under 10 MB'},413),
  }), async c => {
    const { db, room: roomId, actor } = await access(c)
    const allowed = await db.query(`SELECT 1 FROM live_rooms r JOIN live_attendance a ON a.room=r.id
      WHERE r.id=$1 AND r.ended_at IS NULL AND r.presenter=$2 AND a.account=$2 AND a.seen>now()-interval '30 seconds'`, [roomId, actor])
    if (!allowed.rowCount) throw new HttpError(403, 'Presenter access required')
    const file = (await c.req.parseBody())?.file
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024) throw new HttpError(400, 'Choose a file under 10 MB')
    const pages = await renderFile(file)
    const name = file.name.slice(0,255)
    const client = await db.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query(`SELECT id FROM live_rooms r WHERE id=$1 AND ended_at IS NULL AND presenter=$2
        AND EXISTS (SELECT 1 FROM live_attendance WHERE room=r.id AND account=$2 AND seen>now()-interval '30 seconds')
        FOR UPDATE`, [roomId, actor])
      if (!rows.length) throw new HttpError(403, 'Presenter access required')
      const room = rows[0].id
      const document = randomUUID()
      for (const [index, page] of pages.entries()) {
        await client.query('INSERT INTO live_pages VALUES($1,$2,$3,$4,$5,$6)', [room, document, index + 1, name, page.mime, page.bytes])
      }
      await client.query('UPDATE live_rooms SET document=$2,page=1,reviewing=false WHERE id=$1', [room, document])
      await client.query('COMMIT')
      return c.json({ ok: true }, 201)
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  })

  api.get(prefix + '/page/:document/:page', async c => {
    const { db, room: roomId, actor } = await access(c)
    const input = pageInput.safeParse({ document: c.req.param('document'), page: Number(c.req.param('page')) })
    if (!input.success) throw new HttpError(400, 'Invalid page')
    const { rows } = await db.query(`SELECT p.mime,p.bytes FROM live_pages p JOIN live_rooms r ON r.id=p.room
      JOIN live_attendance a ON a.room=r.id
      WHERE r.id=$1 AND r.ended_at IS NULL AND a.account=$2 AND a.seen>now()-interval '30 seconds'
      AND p.document=$3 AND p.page=$4`, [roomId, actor, input.data.document, input.data.page])
    if (!rows.length) throw new HttpError(404, 'Page unavailable')
    return new Response(new Uint8Array(rows[0].bytes), { headers: { 'Content-Type': rows[0].mime, 'X-Content-Type-Options': 'nosniff' } })
  })

  api.post(prefix + '/stage', async c => {
    const { db, room: roomId, actor } = await access(c)
    const input = pageInput.extend({ reviewing: z.boolean() }).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Invalid page')
    const { document, page, reviewing } = input.data
    const result = await db.query(`UPDATE live_rooms r SET document=$3,page=$4,reviewing=$5
      WHERE id=$1 AND ended_at IS NULL AND presenter=$2 AND EXISTS (SELECT 1 FROM live_attendance WHERE room=r.id AND account=$2 AND seen>now()-interval '30 seconds')
      AND EXISTS (SELECT 1 FROM live_pages WHERE room=r.id AND document=$3 AND page=$4)`, [roomId, actor, document, page, reviewing])
    if (!result.rowCount) throw new HttpError(403, 'Presenter access required')
    return c.json({ ok: true })
  })

  api.post(prefix + '/reclaim', async c => {
    const {db,room,actor} = await access(c)
    const result = await db.query(`UPDATE live_rooms r SET presenter=$2,screen_sharing=false
      WHERE r.id=$1 AND r.host_id=$2 AND r.ended_at IS NULL AND EXISTS (
        SELECT 1 FROM live_attendance a WHERE a.room=r.id AND a.account=$2 AND a.seen>now()-interval '30 seconds'
      )`,[room,actor])
    if (!result.rowCount) throw new HttpError(403,'Only the joined host can take back presenting')
    return c.json({ok:true})
  })

  api.post(prefix + '/handoff', async c => {
    const { db, room: roomId, actor } = await access(c)
    const input = z.object({ account:z.string().uuid() }).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Choose a participant')
    const result = await db.query(`UPDATE live_rooms r SET presenter=$3,screen_sharing=false WHERE r.id=$1 AND r.ended_at IS NULL AND r.presenter=$2
      AND EXISTS (SELECT 1 FROM live_attendance a WHERE a.room=r.id AND a.account=$2 AND a.seen>now()-interval '30 seconds')
      AND EXISTS (SELECT 1 FROM live_attendance a
        JOIN auth_accounts u ON u.id=a.account JOIN staff_profiles p ON p.member_id=u.member_id
        WHERE a.room=r.id AND a.account=$3 AND a.seen>now()-interval '30 seconds' AND u.enabled AND p.active)`, [roomId, actor, input.data.account])
    if (!result.rowCount) throw new HttpError(403, 'Only the presenter can pass control to a joined participant')
    return c.json({ ok: true })
  })

  api.post(prefix + '/comment', async c => {
    const { db, room: roomId, actor } = await access(c)
    const input = pageInput.extend({ body: z.string().trim().min(1).max(1000) }).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Enter a comment')
    const { document, page, body } = input.data
    const result = await db.query(`INSERT INTO live_comments(room,document,page,author,body)
      SELECT r.id,$3,$4,$2,$5 FROM live_rooms r JOIN live_attendance a ON a.room=r.id
      JOIN live_pages p ON p.room=r.id AND p.document=$3 AND p.page=$4
      WHERE r.id=$1 AND r.ended_at IS NULL AND a.account=$2 AND a.seen>now()-interval '30 seconds'`, [roomId, actor, document, page, body])
    if (!result.rowCount) throw new HttpError(403, 'Join the session first')
    return c.json({ ok: true }, 201)
  })
}
