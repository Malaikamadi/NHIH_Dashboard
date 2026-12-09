ALTER TABLE live_rooms ADD COLUMN IF NOT EXISTS screen_sharing boolean NOT NULL DEFAULT false;
