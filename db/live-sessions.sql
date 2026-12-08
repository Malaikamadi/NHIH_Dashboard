ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS session_name text;
ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS host_id uuid REFERENCES auth_accounts(id);
ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS join_code text UNIQUE;
ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS listed boolean NOT NULL DEFAULT false;
ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS scheduled_for timestamptz;
ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS ended_at timestamptz;
-- The existing unique room ID still anchors attendance, pages, and comments.
ALTER TABLE live_rooms DROP CONSTRAINT IF EXISTS live_rooms_pkey;
ALTER TABLE live_rooms ALTER COLUMN group_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS live_rooms_group_idx ON live_rooms(group_id);
