import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Hono, Context } from 'hono'
import { getCookie } from 'hono/cookie'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { assigneeIds } from '../src/utils/metrics'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { ensureFileSchema, personalFileDownload } from './personal-files'
import { getPostgresPool } from './postgres'

const prefix = '/account/task-submissions'
const uuid = z.string().uuid()
type Actor = Awaited<ReturnType<typeof identity>>
type TaskRow = { id: string; title: string; assigned_by: string; assigned_to: string; status: string }

let schemaReady: Promise<void> | undefined

function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'Check the submission fields and try again')
  return parsed.data
}

async function withActor<T>(c: Context, operation: (client: PoolClient, actor: Actor) => Promise<T>): Promise<T> {
  const actor = await identity(getCookie(c, 'nhih_session') ?? '')
  await ensureFileSchema()
  const db = getPostgresPool()
  schemaReady ??= (async () => {
    const ready = await db.query(`SELECT to_regclass('task_submissions') IS NOT NULL
      AND to_regclass('task_reference_files') IS NOT NULL AS ready`)
    if (!ready.rows[0].ready) {
      const sql = await readFile(resolve('db/task-submissions.sql'), 'utf8')
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nhih-task-submissions-schema'));" + sql)
    }
  })().catch(error => {
    schemaReady = undefined
    throw error
  })
  await schemaReady
  const client = await db.connect()
  try {
    await client.query('BEGIN')
    const result = await operation(client, actor)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

const activeStaff = `FROM auth_accounts a JOIN staff_profiles p ON p.member_id=a.member_id
  WHERE a.enabled AND p.active`

async function taskRow(client: PoolClient, taskId: string, lock = false) {
  const result = await client.query<TaskRow>(
    'SELECT id,title,assigned_by,assigned_to,status FROM tasks WHERE id=$1' + (lock ? ' FOR UPDATE' : ''), [taskId],
  )
  const task = result.rows[0]
  if (!task) throw new HttpError(404, 'Task unavailable')
  return task
}

async function taskReviewer(client: PoolClient, task: TaskRow, assignee: string) {
  const {rows} = await client.query<{id: string; full_name: string}>(`
    SELECT a.id,p.full_name ${activeStaff}
    AND a.id<>$2 AND (a.member_id=$1 OR EXISTS (
      SELECT 1 FROM auth_account_roles r WHERE r.account_id=a.id AND r.role='operations_manager'
    )) ORDER BY (a.member_id=$1) DESC,p.full_name,a.id LIMIT 1`, [task.assigned_by,assignee])
  return rows[0] ?? null
}

function assertAssignee(task: TaskRow, actor: Actor) {
  if (!assigneeIds(task.assigned_to).includes(actor.member_id)) throw new HttpError(404, 'Task unavailable')
}

async function assertReviewAccess(client: PoolClient, task: TaskRow, actor: Actor) {
  if (task.assigned_by === actor.member_id || actor.roles.includes('operations_manager')) return
  const result = await client.query('SELECT 1 FROM task_submissions WHERE task_id=$1 AND reviewer=$2 LIMIT 1', [task.id,actor.id])
  if (!result.rowCount) throw new HttpError(404, 'Task unavailable')
}

export function registerTaskSubmissions(api: Hono) {
  api.use(prefix + '/*', async (c, next) => { c.header('Cache-Control', 'private, no-store'); await next() })

  api.get(prefix + '/attention', async c => c.json(await withActor(c, async (db,actor) => {
    const [latest, pending] = await Promise.all([
      db.query(`SELECT DISTINCT ON (s.task_id) s.task_id,s.status,s.review_note
        FROM task_submissions s JOIN tasks t ON t.id=s.task_id WHERE s.assignee=$1
        ORDER BY s.task_id,s.submitted_at DESC,s.id DESC`,[actor.id]),
      db.query(`SELECT count(*)::int AS count FROM task_submissions s
        JOIN tasks t ON t.id=s.task_id JOIN auth_accounts a ON a.id=s.assignee
        WHERE s.reviewer=$1 AND s.status='awaiting_review'
        AND CASE WHEN left(ltrim(t.assigned_to),1)='['
          THEN t.assigned_to::jsonb ? a.member_id ELSE t.assigned_to=a.member_id END`,[actor.id]),
    ])
    return { submissions:latest.rows, pending:pending.rows[0].count }
  })))

  api.get(prefix + '/queue', async c => c.json(await withActor(c, async (db, actor) => {
    const [assigned, reviews] = await Promise.all([
      db.query<TaskRow>(`SELECT id,title,assigned_by,assigned_to,status FROM tasks
        WHERE assigned_by=$1 OR $2::boolean ORDER BY due_date DESC`, [actor.member_id,actor.roles.includes('operations_manager')]),
      db.query(`SELECT s.id,s.task_id,t.title,s.name,s.note,s.status,s.review_note,s.submitted_at,
        p.full_name AS assignee FROM task_submissions s
        JOIN tasks t ON t.id=s.task_id JOIN auth_accounts a ON a.id=s.assignee
        JOIN staff_profiles p ON p.member_id=a.member_id
        WHERE s.reviewer=$1 AND CASE WHEN left(ltrim(t.assigned_to),1)='['
          THEN t.assigned_to::jsonb ? a.member_id ELSE t.assigned_to=a.member_id END
        ORDER BY (s.status='awaiting_review') DESC,s.submitted_at DESC LIMIT 50`, [actor.id]),
    ])
    return { tasks: assigned.rows.map(({id,title}) => ({id,title})), reviews:reviews.rows }
  })))

  api.get(prefix + '/task/:task', async c => c.json(await withActor(c, async (db,actor) => {
    const task = await taskRow(db,c.req.param('task') ?? '')
    assertAssignee(task, actor)
    const [reviewer, references, submissions] = await Promise.all([
      taskReviewer(db,task,actor.id),
      db.query('SELECT id,name FROM task_reference_files WHERE task_id=$1 ORDER BY name,id',[task.id]),
      db.query(`SELECT s.id,s.name,s.note,s.status,s.review_note,s.submitted_at,p.full_name AS reviewer
        FROM task_submissions s JOIN auth_accounts a ON a.id=s.reviewer
        JOIN staff_profiles p ON p.member_id=a.member_id WHERE s.task_id=$1 AND s.assignee=$2
        ORDER BY s.submitted_at DESC,s.id DESC LIMIT 20`,[task.id,actor.id]),
    ])
    return {reviewer:reviewer?.full_name ?? null,references:references.rows,submissions:submissions.rows,completed:task.status==='completed'}
  })))

  api.post(prefix + '/task/:task/submit', async c => {
    const {file,note} = validate(z.object({file:uuid,note:z.string().trim().max(2000)}),await c.req.json().catch(() => null))
    return c.json(await withActor(c,async (db,actor) => {
      const task = await taskRow(db,c.req.param('task') ?? '',true)
      assertAssignee(task,actor)
      if (task.status === 'completed') throw new HttpError(409,'This task is already completed')
      const latest = await db.query(`SELECT status FROM task_submissions WHERE task_id=$1 AND assignee=$2
        ORDER BY submitted_at DESC,id DESC LIMIT 1`,[task.id,actor.id])
      if (latest.rows[0] && latest.rows[0].status !== 'changes_requested') {
        throw new HttpError(409,'This task already has a submission in review or approved')
      }
      const reviewer = await taskReviewer(db,task,actor.id)
      if (!reviewer) throw new HttpError(409,'An active reviewer is required')
      const result = await db.query(`INSERT INTO task_submissions(task_id,assignee,reviewer,name,content,note)
        SELECT $1,$2,$3,name,content,$4 FROM personal_files
        WHERE id=$5 AND owner_id=$2 AND deleted_at IS NULL RETURNING id`,[task.id,actor.id,reviewer.id,note,file])
      if (!result.rowCount) throw new HttpError(404,'Choose a file you own in My Files')
      return result.rows[0]
    }),201)
  })

  api.post(prefix + '/task/:task/references', async c => {
    const {file} = validate(z.object({file:uuid}),await c.req.json().catch(() => null))
    return c.json(await withActor(c,async (db,actor) => {
      const task = await taskRow(db,c.req.param('task') ?? '',true)
      await assertReviewAccess(db,task,actor)
      const result = await db.query(`INSERT INTO task_reference_files(task_id,added_by,source_file,name,content)
        SELECT $1,$2,id,name,content FROM personal_files WHERE id=$3 AND owner_id=$2 AND deleted_at IS NULL
        ON CONFLICT(task_id,source_file) DO NOTHING RETURNING id`,[task.id,actor.id,file])
      if (!result.rowCount) throw new HttpError(409,'File unavailable or already attached')
      return result.rows[0]
    }),201)
  })

  api.get(prefix + '/reference/:id', async c => withActor(c,async (db,actor) => {
    const {rows:[file]} = await db.query('SELECT task_id,name,content FROM task_reference_files WHERE id=$1',[validate(uuid,c.req.param('id'))])
    if (!file) throw new HttpError(404,'File unavailable')
    const task = await taskRow(db,file.task_id)
    if (!assigneeIds(task.assigned_to).includes(actor.member_id)) await assertReviewAccess(db,task,actor)
    return personalFileDownload(file.name,file.content)
  }))

  api.get(prefix + '/submission/:id', async c => withActor(c,async (db,actor) => {
    const {rows:[file]} = await db.query(`SELECT s.*,a.member_id FROM task_submissions s
      JOIN auth_accounts a ON a.id=s.assignee WHERE s.id=$1 AND (s.assignee=$2 OR s.reviewer=$2)`,
      [validate(uuid,c.req.param('id')),actor.id])
    if (!file) throw new HttpError(404,'File unavailable')
    const task = await taskRow(db,file.task_id)
    if (!assigneeIds(task.assigned_to).includes(file.member_id)) throw new HttpError(404,'File unavailable')
    return personalFileDownload(file.name,file.content)
  }))

  api.post(prefix + '/submission/:id/review', async c => {
    const {decision,note} = validate(z.object({
      decision:z.enum(['approved','changes_requested']),note:z.string().trim().max(2000),
    }),await c.req.json().catch(() => null))
    if (decision === 'changes_requested' && !note) throw new HttpError(400,'Explain what needs to change')
    return c.json(await withActor(c,async (db,actor) => {
      const submissionId = validate(uuid,c.req.param('id'))
      const {rows:[submission]} = await db.query(`SELECT s.task_id,a.member_id FROM task_submissions s
        JOIN auth_accounts a ON a.id=s.assignee WHERE s.id=$1 AND s.reviewer=$2`,[submissionId,actor.id])
      if (!submission) throw new HttpError(404,'Submission unavailable')
      const task = await taskRow(db,submission.task_id,true)
      if (!assigneeIds(task.assigned_to).includes(submission.member_id)) throw new HttpError(409,'This task has been reassigned')
      const result = await db.query(`UPDATE task_submissions SET status=$3,review_note=$4,reviewed_at=now()
        WHERE id=$1 AND reviewer=$2 AND status='awaiting_review' RETURNING id`,[submissionId,actor.id,decision,note])
      if (!result.rowCount) throw new HttpError(409,'This submission has already been reviewed')
      return {ok:true}
    }))
  })
}
