import type { Pool } from 'pg'

let ready: Promise<unknown> | undefined
export async function ensureHubFeed(db: Pool) {
  ready ??= db.query(`
    SELECT pg_advisory_xact_lock(hashtext('nhih-hub-feed'));
    CREATE TABLE IF NOT EXISTS hub_feed_posts (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      author uuid REFERENCES auth_accounts(id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('poll','shoutout','intro')),
      title text NOT NULL,
      body text NOT NULL,
      audience uuid REFERENCES auth_groups(id) ON DELETE CASCADE,
      options text[] NOT NULL DEFAULT '{}',
      closes_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE hub_feed_posts ALTER COLUMN author DROP NOT NULL;
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_constraint
        WHERE conrelid='hub_feed_posts'::regclass AND conname='hub_feed_posts_author_fkey' AND confdeltype<>'c') THEN
        ALTER TABLE hub_feed_posts DROP CONSTRAINT hub_feed_posts_author_fkey;
        ALTER TABLE hub_feed_posts ADD CONSTRAINT hub_feed_posts_author_fkey
          FOREIGN KEY (author) REFERENCES auth_accounts(id) ON DELETE CASCADE;
      END IF;
    END $$;
    ALTER TABLE hub_feed_posts ADD COLUMN IF NOT EXISTS source_key text;
    CREATE UNIQUE INDEX IF NOT EXISTS hub_feed_source_unique ON hub_feed_posts(source_key);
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

