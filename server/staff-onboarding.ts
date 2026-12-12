import type { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

let schema: Promise<unknown> | undefined

async function onboardingDb() {
  const db = getPostgresPool()
  schema ??= db.query(`
    SELECT pg_advisory_xact_lock(hashtext('nhih-staff-onboarding'));
    CREATE TABLE IF NOT EXISTS staff_onboarding (
      member_id text PRIMARY KEY REFERENCES staff_profiles(member_id),
      supervisor text NOT NULL,
      buddy text NOT NULL,
      orientation_at timestamptz NOT NULL,
      venue text NOT NULL,
      assignment text NOT NULL,
      access_required text NOT NULL,
      guide_read_at timestamptz,
      access_ready_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      guide_version integer NOT NULL DEFAULT 1
    )`).catch(error => {
    schema = undefined
    throw error
  })
  await schema
  return db
}

const plan = z.object({
  memberId: z.string().min(1).max(200),
  supervisor: z.string().trim().min(1).max(150),
  buddy: z.string().trim().min(1).max(150),
  orientation: z.iso.datetime(),
  venue: z.string().trim().min(1).max(200),
  assignment: z.string().trim().min(1).max(500),
  access: z.string().trim().min(1).max(300),
})

export function registerStaffOnboarding(api: Hono) {
  const actorFor = (token?: string) => identity(token ?? '')
  async function requireManager(token?: string) {
    const actor = await actorFor(token)
    if (!actor.roles.some((role: string) => role === 'operations_manager' || role === 'super_admin')) {
      throw new HttpError(403, 'Operations Manager access required')
    }
  }

  api.get('/account/onboarding', async c => {
    const actor = await actorFor(getCookie(c, 'nhih_session'))
    const db = await onboardingDb()
    const { rows } = await db.query('SELECT * FROM staff_onboarding WHERE member_id=$1', [actor.member_id])
    return c.json(rows[0] ?? null)
  })

  api.post('/account/onboarding/read', async c => {
    const actor = await actorFor(getCookie(c, 'nhih_session'))
    const db = await onboardingDb()
    const input = z.object({version: z.number().int().positive()}).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Open the current induction guide')
    const { rows } = await db.query(`
      UPDATE staff_onboarding SET guide_read_at=coalesce(guide_read_at,now())
      WHERE member_id=$1 AND guide_version=$2 RETURNING *`, [actor.member_id, input.data.version])
    if (!rows.length) throw new HttpError(409, 'The induction guide changed. Reopen My Workspace to read the latest version.')
    return c.json(rows[0])
  })

  api.get('/account/onboarding/manage', async c => {
    await requireManager(getCookie(c, 'nhih_session'))
    const db = await onboardingDb()
    const { rows } = await db.query(`
      SELECT p.member_id,p.full_name,p.job_title,coalesce(a.enabled,false) AS activated,
        o.supervisor,o.buddy,o.orientation_at,o.venue,o.assignment,o.access_required,
        o.guide_read_at,o.access_ready_at,o.created_at
      FROM staff_profiles p
      LEFT JOIN staff_onboarding o ON o.member_id=p.member_id
      LEFT JOIN auth_accounts a ON a.member_id=p.member_id
      WHERE p.active ORDER BY p.full_name`)
    return c.json(rows)
  })

  api.post('/account/onboarding/manage', async c => {
    await requireManager(getCookie(c, 'nhih_session'))
    const input = plan.safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Complete all onboarding plan fields')
    const p = input.data
    const db = await onboardingDb()
    const result = await db.query(`
      INSERT INTO staff_onboarding (member_id,supervisor,buddy,orientation_at,venue,assignment,access_required)
      SELECT member_id,$2,$3,$4,$5,$6,$7 FROM staff_profiles WHERE member_id=$1 AND active
      ON CONFLICT (member_id) DO UPDATE SET
        supervisor=excluded.supervisor, buddy=excluded.buddy, orientation_at=excluded.orientation_at,
        venue=excluded.venue, assignment=excluded.assignment, access_required=excluded.access_required,
        guide_version=staff_onboarding.guide_version + 1,
        guide_read_at=CASE WHEN (staff_onboarding.supervisor,staff_onboarding.buddy,staff_onboarding.orientation_at,staff_onboarding.venue,staff_onboarding.assignment,staff_onboarding.access_required)
          IS DISTINCT FROM (excluded.supervisor,excluded.buddy,excluded.orientation_at,excluded.venue,excluded.assignment,excluded.access_required)
          THEN NULL ELSE staff_onboarding.guide_read_at END,
        access_ready_at=CASE WHEN staff_onboarding.access_required=excluded.access_required
          THEN staff_onboarding.access_ready_at ELSE NULL END
      RETURNING member_id`, [p.memberId, p.supervisor, p.buddy, p.orientation, p.venue, p.assignment, p.access])
    if (!result.rowCount) throw new HttpError(404, 'Active staff member not found')
    return c.json({ saved: true })
  })

  api.post('/account/onboarding/manage/access', async c => {
    await requireManager(getCookie(c, 'nhih_session'))
    const input = z.object({memberId: z.string().min(1).max(200), access: z.string().min(1).max(300)}).safeParse(await c.req.json().catch(() => null))
    if (!input.success) throw new HttpError(400, 'Select an onboarding plan')
    const db = await onboardingDb()
    const result = await db.query(`
      UPDATE staff_onboarding SET access_ready_at=coalesce(access_ready_at,now())
      WHERE member_id=$1 AND access_required=$2`, [input.data.memberId, input.data.access])
    if (!result.rowCount) throw new HttpError(409, 'The onboarding plan changed. Reload it before confirming access.')
    return c.json({ saved: true })
  })
}
