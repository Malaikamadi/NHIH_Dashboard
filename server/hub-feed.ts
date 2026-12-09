import type { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { z } from 'zod'
import { identity } from './account-auth'
import { HttpError } from './errors'
import { getPostgresPool } from './postgres'

let ready: Promise<unknown> | undefined
async function feedDb() {
  const db = getPostgresPool()
  ready ??= db.query(`
    SELECT pg_advisory_xact_lock(hashtext('nhih-hub-feed'));
    CREATE TABLE IF NOT EXISTS hub_feed_posts (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      author uuid NOT NULL REFERENCES auth_accounts(id),
      kind text NOT NULL CHECK (kind IN ('poll','shoutout','intro')),
      title text NOT NULL,
      body text NOT NULL,
      audience uuid REFERENCES auth_groups(id) ON DELETE CASCADE,
      options text[] NOT NULL DEFAULT '{}',
      closes_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS hub_feed_votes (
      post_id bigint REFERENCES hub_feed_posts(id) ON DELETE CASCADE,
      voter uuid REFERENCES auth_accounts(id),
      choice integer NOT NULL,
      PRIMARY KEY(post_id,voter)
    );
    CREATE TABLE IF NOT EXISTS hub_feed_reactions (
      post_id bigint REFERENCES hub_feed_posts(id) ON DELETE CASCADE,
      actor uuid REFERENCES auth_accounts(id),
      PRIMARY KEY(post_id,actor)
    );
    CREATE TABLE IF NOT EXISTS hub_feed_comments (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      post_id bigint NOT NULL REFERENCES hub_feed_posts(id) ON DELETE CASCADE,
      author uuid NOT NULL REFERENCES auth_accounts(id),
      body text NOT NULL
    );`).catch(error => { ready = undefined; throw error })
  await ready
  return db
}

const visible = '(p.audience IS NULL OR EXISTS (SELECT 1 FROM auth_group_members gm WHERE gm.group_id=p.audience AND gm.account_id=$1))'
const text = (max: number) => z.string().trim().min(1).max(max)
const audience = z.uuid().nullable()
const postInput = z.discriminatedUnion('kind', [
  z.object({kind:z.literal('poll'), title:text(150), options:z.array(text(100)).min(2).max(6), closes:z.iso.datetime(), audience}),
  z.object({kind:z.literal('shoutout'), title:text(150), body:text(1000), audience}),
  z.object({kind:z.literal('intro'), body:text(1000), audience}),
])
const actionInput = z.discriminatedUnion('kind', [
  z.object({kind:z.literal('vote'), choice:z.number().int().min(1).max(6)}),
  z.object({kind:z.literal('react'), active:z.boolean()}),
  z.object({kind:z.literal('comment'), body:text(1000)}),
])

export function registerHubFeed(api: Hono) {
  api.get('/account/hub-feed', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const db = await feedDb()
    const [posts, groups] = await Promise.all([
      db.query(`SELECT p.id,p.author,p.kind,p.title,p.body,p.options,p.closes_at,p.closes_at<=now() AS closed,
        sp.full_name,sp.job_title,a.enabled AND sp.active AS can_message,g.name AS audience,
        (SELECT choice FROM hub_feed_votes WHERE post_id=p.id AND voter=$1) AS choice,
        CASE WHEN p.closes_at<=now() THEN (SELECT json_object_agg(choice,total) FROM
          (SELECT choice,count(*)::int AS total FROM hub_feed_votes WHERE post_id=p.id GROUP BY choice) counts) END AS totals,
        (SELECT count(*)::int FROM hub_feed_reactions WHERE post_id=p.id) AS reactions,
        EXISTS(SELECT 1 FROM hub_feed_reactions WHERE post_id=p.id AND actor=$1) AS reacted,
        COALESCE((SELECT json_agg(latest ORDER BY latest.id) FROM (
          SELECT hc.id, hc.body, cp.full_name FROM hub_feed_comments hc
          JOIN auth_accounts ca ON ca.id=hc.author JOIN staff_profiles cp ON cp.member_id=ca.member_id
          WHERE hc.post_id=p.id ORDER BY hc.id DESC LIMIT 20
        ) latest),'[]') AS comments
        FROM hub_feed_posts p JOIN auth_accounts a ON a.id=p.author JOIN staff_profiles sp ON sp.member_id=a.member_id
        LEFT JOIN auth_groups g ON g.id=p.audience WHERE ${visible} ORDER BY p.id DESC LIMIT 30`, [actor.id]),
      db.query('SELECT g.id,g.name FROM auth_groups g JOIN auth_group_members gm ON gm.group_id=g.id WHERE gm.account_id=$1 ORDER BY g.name',[actor.id]),
    ])
    return c.json({posts:posts.rows,groups:groups.rows})
  })
  api.post('/account/hub-feed', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const parsed = postInput.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) throw new HttpError(400,'Complete the required post fields.')
    const post = parsed.data
    if (post.kind === 'poll' && (Date.parse(post.closes) <= Date.now() ||
      new Set(post.options.map(option => option.toLowerCase())).size !== post.options.length)) {
      throw new HttpError(400,'Use distinct poll choices and a future closing time.')
    }
    const db = await feedDb()
    const result = await db.query(`INSERT INTO hub_feed_posts(author,kind,title,body,audience,options,closes_at)
      SELECT $1,$2,$3,$4,$5,$6,$7 WHERE $5::uuid IS NULL OR EXISTS
      (SELECT 1 FROM auth_group_members WHERE account_id=$1 AND group_id=$5) RETURNING id`,
      [actor.id,post.kind,post.kind==='intro'?'Meet '+actor.full_name:post.title,
       post.kind==='poll'?'':post.body,post.audience,post.kind==='poll'?post.options:[],post.kind==='poll'?post.closes:null])
    if (!result.rowCount) throw new HttpError(403,'You must belong to the selected group.')
    return c.json(result.rows[0],201)
  })
  api.post('/account/hub-feed/:id/action', async c => {
    const actor = await identity(getCookie(c,'nhih_session') ?? '')
    const id = c.req.param('id')
    if (!/^[1-9][0-9]{0,17}$/.test(id)) throw new HttpError(404,'Post not found.')
    const parsed = actionInput.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) throw new HttpError(400,'Choose a valid action.')
    const action = parsed.data
    const db = await feedDb()
    if (action.kind === 'vote') {
      const result = await db.query(`INSERT INTO hub_feed_votes(post_id,voter,choice)
        SELECT p.id,$1,$3 FROM hub_feed_posts p WHERE p.id=$2 AND ${visible}
        AND p.kind='poll' AND p.closes_at>clock_timestamp() AND $3<=cardinality(p.options)
        ON CONFLICT(post_id,voter) DO UPDATE SET choice=EXCLUDED.choice
        WHERE EXISTS(SELECT 1 FROM hub_feed_posts WHERE id=$2 AND closes_at>clock_timestamp())`,[actor.id,id,action.choice])
      if (!result.rowCount) throw new HttpError(409,'This poll is closed or unavailable.')
    } else {
      const post = await db.query(`SELECT 1 FROM hub_feed_posts p WHERE p.id=$2 AND ${visible} AND p.kind='shoutout'`,[actor.id,id])
      if (!post.rowCount) throw new HttpError(404,'Shout-out not found.')
      if (action.kind === 'comment') await db.query('INSERT INTO hub_feed_comments(post_id,author,body) VALUES($1,$2,$3)',[id,actor.id,action.body])
      else if (action.active) await db.query('INSERT INTO hub_feed_reactions(post_id,actor) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,actor.id])
      else await db.query('DELETE FROM hub_feed_reactions WHERE post_id=$1 AND actor=$2',[id,actor.id])
    }
    return c.json({ok:true})
  })
}
