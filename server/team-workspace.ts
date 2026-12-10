import { ensureHubFeed } from './hub-feed-storage'
import type { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { displayStatus } from '../src/utils/metrics'
import { getAssignedTasks } from './db'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

const uuid = z.string().uuid()
const title = z.string().trim().min(1).max(200)
const status = z.enum(['To do', 'In progress', 'Blocked', 'Done'])
const documentUrl = z.string().trim().max(2048).url().refine(value => new URL(value).protocol === 'https:')

function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new HttpError(400, 'Check the workspace fields and try again')
  return result.data
}

const tasksSql = `
  SELECT t.id, t.owner_id, t.title, t.due_on::text, t.status, p.full_name AS owner,
    COALESCE((SELECT json_agg(history ORDER BY history.id DESC) FROM (
      SELECT u.id, u.status, u.note, u.created_at, author.full_name
      FROM workspace_task_updates u
      JOIN auth_accounts account ON account.id=u.author_id
      JOIN staff_profiles author ON author.member_id=account.member_id
      WHERE u.task_id=t.id ORDER BY u.id DESC LIMIT 20
    ) history), '[]'::json) AS updates
  FROM workspace_tasks t
  JOIN auth_accounts a ON a.id=t.owner_id
  JOIN staff_profiles p ON p.member_id=a.member_id
`

const functionalGroups = ['Data engineering', 'Data analyses', 'Leadership', 'Operations', 'HMIS'] as const

const departmentGroups = new Map<string, string>([
  ...functionalGroups.map(name => [name.toLowerCase(), name] as const),
  ['data analysis', 'Data analyses'],
  ['data analytics', 'Data analyses'],
])

export function registerTeamWorkspace(api: Hono) {
  api.post('/account/group-memberships/import-staff', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    if (!actor.roles.includes('operations_manager')) throw new HttpError(403, 'Operations Manager access required')
    const result = await getPostgresPool().query(`
      WITH team AS (
        INSERT INTO auth_groups (id,name) VALUES (gen_random_uuid(),'All NHIH Staff')
        ON CONFLICT (lower(name)) DO UPDATE SET name=EXCLUDED.name RETURNING id
      ), added AS (
        INSERT INTO auth_group_members (group_id,account_id)
        SELECT team.id,a.id FROM team CROSS JOIN auth_accounts a
        JOIN staff_profiles p ON p.member_id=a.member_id
        WHERE a.enabled AND p.active
        ON CONFLICT (group_id,account_id) DO NOTHING RETURNING account_id
      ), audited AS (
        INSERT INTO auth_audit (actor_id,action,target_type,target_id)
        SELECT $1,'staff_roster_imported','group',team.id::text
        FROM team WHERE EXISTS (SELECT 1 FROM added)
      )
      SELECT team.id, (SELECT count(*)::int FROM added) AS added
      FROM team
    `, [actor.id])
    return c.json(result.rows[0])
  })

  api.get('/account/group-memberships', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    if (!actor.roles.includes('operations_manager')) throw new HttpError(403, 'Operations Manager access required')
    const db = getPostgresPool()
    const [groups, staff, memberships] = await Promise.all([
      db.query('SELECT id,name FROM auth_groups ORDER BY name'),
      db.query(`SELECT a.id,p.member_id,p.full_name,p.job_title,p.department,
        (p.active AND COALESCE(a.enabled,false)) AS assignable,
        CASE WHEN NOT p.active THEN 'Inactive staff profile'
             WHEN a.id IS NULL THEN 'Needs Staff Access activation'
             WHEN NOT a.enabled THEN 'Account disabled'
             ELSE 'Account enabled' END AS status
        FROM staff_profiles p LEFT JOIN auth_accounts a ON a.member_id=p.member_id
        ORDER BY p.full_name,p.member_id`),
      db.query('SELECT group_id,account_id FROM auth_group_members'),
    ])
    const byName = new Map(groups.rows.map(group => [group.name.toLowerCase(), group.id]))
    const options = functionalGroups.map(name => ({
      id: byName.get(name.toLowerCase()) ?? name,
      name,
    }))
    const functionalNames = new Set(functionalGroups.map(name => name.toLowerCase()))
    const roster = staff.rows.map(person => ({
      ...person,
      departmentGroup: departmentGroups.get(person.department.trim().replace(/\s+/g, ' ').toLowerCase()) ?? null,
    }))
    return c.json({
      groups: [...options, ...groups.rows.filter(group => !functionalNames.has(group.name.toLowerCase()))],
      staff: roster,
      memberships: memberships.rows,
    })
  })

  api.post('/account/group-memberships', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    if (!actor.roles.includes('operations_manager')) throw new HttpError(403, 'Operations Manager access required')
    const input = validate(z.object({ group: z.union([uuid, z.enum(functionalGroups)]), account: uuid }), await c.req.json().catch(() => null))
    const result = await getPostgresPool().query(`
      WITH target_account AS (
        SELECT a.id FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
        WHERE a.id=$2 AND a.enabled AND p.active
      ), created_group AS (
        INSERT INTO auth_groups(id,name)
        SELECT gen_random_uuid(),$4 FROM target_account WHERE $4::text IS NOT NULL
        ON CONFLICT (lower(name)) DO UPDATE SET name=auth_groups.name RETURNING id
      ), selected_group AS (
        SELECT id FROM created_group
        UNION ALL
        SELECT id FROM auth_groups WHERE id=$1
      ), eligible AS (
        SELECT g.id AS group_id,a.id AS account_id FROM selected_group g CROSS JOIN target_account a
      ), added AS (
        INSERT INTO auth_group_members(group_id,account_id)
        SELECT group_id,account_id FROM eligible
        ON CONFLICT (group_id,account_id) DO NOTHING RETURNING group_id,account_id
      ), audited AS (
        INSERT INTO auth_audit(actor_id,action,target_type,target_id)
        SELECT $3,'group_member_added','group_membership',account_id::text || '/' || group_id::text FROM added
      )
      SELECT (SELECT group_id FROM eligible) AS group_id,
             EXISTS (SELECT 1 FROM added) AS added
    `, [
      uuid.safeParse(input.group).success ? input.group : null,
      input.account,
      actor.id,
      uuid.safeParse(input.group).success ? null : input.group,
    ])
    if (!result.rows[0].group_id) throw new HttpError(400, 'Select an existing group and an enabled staff account')
    return c.json({ added: result.rows[0].added, groupId: result.rows[0].group_id })
  })

  api.get('/account/workspace/operations-tasks', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    const tasks = await getAssignedTasks(actor.member_id)
    const now = new Date()
    c.header('Cache-Control', 'private, no-store')
    return c.json(tasks.map(task => ({
      id: task.id,
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      recordedAt: task.completedAt ?? task.createdAt,
      status: displayStatus(task, now),
      priority: task.priority,
      progress: task.progress,
    })))
  })

  api.get('/account/workspace', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    const db = getPostgresPool()
    const [groups, tasks] = await Promise.all([
      db.query(`SELECT g.id,g.name FROM auth_groups g JOIN auth_group_members m ON m.group_id=g.id
                WHERE m.account_id=$1 ORDER BY g.name`, [actor.id]),
      db.query(tasksSql + ` WHERE t.owner_id=$1 AND EXISTS (
        SELECT 1 FROM auth_group_members m WHERE m.group_id=t.group_id AND m.account_id=$1
      ) ORDER BY t.due_on,t.title`, [actor.id]),
    ])
    return c.json({ groups: groups.rows, tasks: tasks.rows, canAssign: actor.roles.includes('super_admin') })
  })

  api.get('/account/workspace/:group', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    const group = validate(uuid, c.req.param('group'))
    const db = getPostgresPool()
    const member = await db.query('SELECT 1 FROM auth_group_members WHERE group_id=$1 AND account_id=$2', [group, actor.id])
    if (!member.rowCount) throw new HttpError(403, 'Team membership required')
    const [tasks, documents, members] = await Promise.all([
      db.query(tasksSql + ' WHERE t.group_id=$1 ORDER BY t.due_on,t.title', [group]),
      db.query(`SELECT d.id,d.title,d.url,d.task_id,d.created_at,p.full_name
        FROM workspace_documents d JOIN auth_accounts a ON a.id=d.author_id
        JOIN staff_profiles p ON p.member_id=a.member_id WHERE d.group_id=$1 ORDER BY d.created_at DESC`, [group]),
      db.query(`SELECT a.id,p.member_id,p.full_name,p.job_title,
          CASE WHEN NOT p.active THEN 'Inactive'
               WHEN a.enabled THEN 'Account enabled'
               WHEN a.id IS NOT NULL THEN 'Account disabled'
               ELSE 'Awaiting activation' END AS account_status,
          (p.active AND COALESCE(a.enabled,false)) AS assignable
        FROM staff_profiles p
        LEFT JOIN auth_accounts a ON a.member_id=p.member_id
        WHERE EXISTS (SELECT 1 FROM auth_group_members m WHERE m.group_id=$1 AND m.account_id=a.id)
          OR (a.id IS NULL AND EXISTS (
            SELECT 1 FROM auth_invitations i WHERE i.member_id=p.member_id AND i.group_id=$1
              AND i.revoked_at IS NULL
          ))
        ORDER BY p.full_name,p.member_id`, [group]),
    ])
    return c.json({ tasks: tasks.rows, documents: documents.rows, members: members.rows })
  })

  api.post('/account/workspace/:group/tasks', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    if (!actor.roles.includes('super_admin')) throw new HttpError(403, 'Administrator access required')
    const group = validate(uuid, c.req.param('group'))
    const input = validate(z.object({ title, owner: uuid, due: z.iso.date() }), await c.req.json().catch(() => null))
    const result = await getPostgresPool().query(`INSERT INTO workspace_tasks(group_id,owner_id,title,due_on)
      SELECT m.group_id,m.account_id,$4,$5 FROM auth_group_members m
      JOIN auth_accounts a ON a.id=m.account_id JOIN staff_profiles p ON p.member_id=a.member_id
      WHERE m.group_id=$1 AND m.account_id=$2 AND a.enabled AND p.active
      AND EXISTS (SELECT 1 FROM auth_group_members admin WHERE admin.group_id=$1 AND admin.account_id=$3)
      RETURNING id`, [group, input.owner, actor.id, input.title, input.due])
    if (!result.rowCount) throw new HttpError(403, 'Select an active member of your team')
    return c.json(result.rows[0], 201)
  })

  api.post('/account/workspace/tasks/:task/update', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    const task = validate(uuid, c.req.param('task'))
    const input = validate(z.object({ status, note: z.string().trim().min(1).max(2000) }), await c.req.json().catch(() => null))
    const db = await ensureHubFeed(getPostgresPool())
    const result = await db.query(`WITH previous AS MATERIALIZED (
      SELECT t.id,t.status,t.owner_id,t.group_id,t.title FROM workspace_tasks t
      WHERE t.id=$1 AND EXISTS (
        SELECT 1 FROM auth_group_members m WHERE m.group_id=t.group_id AND m.account_id=$2
      ) FOR UPDATE
    ), updated AS (
      UPDATE workspace_tasks t SET status=$3 FROM previous p WHERE t.id=p.id
      RETURNING p.id,p.status AS previous_status,p.owner_id,p.group_id,p.title
    ), recognition AS (
      INSERT INTO hub_feed_posts(kind,title,body,audience,source_key)
      SELECT 'shoutout','Well done, ' || s.full_name || '!',u.title,u.group_id,'workspace-task:' || u.id::text
      FROM updated u JOIN auth_accounts a ON a.id=u.owner_id JOIN staff_profiles s ON s.member_id=a.member_id
      WHERE $3='Done' AND u.previous_status<>'Done' ON CONFLICT(source_key) DO NOTHING
    ) INSERT INTO workspace_task_updates(task_id,author_id,status,note)
      SELECT id,$2,$3,$4 FROM updated RETURNING id`, [task, actor.id, input.status, input.note])
    if (!result.rowCount) throw new HttpError(404, 'Task unavailable')
    return c.json({ ok: true })
  })

  api.post('/account/workspace/:group/documents', async c => {
    const actor = await identity(getCookie(c, 'nhih_session') ?? '')
    const group = validate(uuid, c.req.param('group'))
    const input = validate(z.object({ title, url: documentUrl, task: uuid.nullable() }), await c.req.json().catch(() => null))
    const result = await getPostgresPool().query(`INSERT INTO workspace_documents(group_id,author_id,task_id,title,url)
      SELECT $1,$2,$3,$4,$5 FROM auth_group_members m WHERE m.group_id=$1 AND m.account_id=$2
        AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM workspace_tasks t WHERE t.id=$3 AND t.group_id=m.group_id))
      RETURNING id`, [group, actor.id, input.task, input.title, input.url])
    if (!result.rowCount) throw new HttpError(403, 'Select a task in your team')
    return c.json(result.rows[0], 201)
  })
}
