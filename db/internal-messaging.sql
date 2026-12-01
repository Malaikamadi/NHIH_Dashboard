BEGIN;
CREATE TABLE IF NOT EXISTS auth_groups (
 id uuid PRIMARY KEY,
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100)
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_group_name_unique ON auth_groups(lower(name));
CREATE TABLE IF NOT EXISTS auth_group_members (
 group_id uuid NOT NULL REFERENCES auth_groups(id),
 account_id uuid NOT NULL REFERENCES auth_accounts(id),
 PRIMARY KEY(group_id,account_id)
);
CREATE TABLE IF NOT EXISTS direct_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 sender_id uuid NOT NULL REFERENCES auth_accounts(id),
 recipient_id uuid NOT NULL REFERENCES auth_accounts(id),
 body text NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 4000),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz,
 CHECK(sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS direct_messages_sender ON direct_messages(sender_id,recipient_id,id DESC);
CREATE INDEX IF NOT EXISTS direct_messages_recipient ON direct_messages(recipient_id,sender_id,id DESC);
CREATE INDEX IF NOT EXISTS direct_messages_unread ON direct_messages(recipient_id) WHERE read_at IS NULL;
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS reply_to bigint REFERENCES direct_messages(id) ON DELETE SET NULL;
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS sender_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS recipient_hidden boolean NOT NULL DEFAULT false;
COMMIT;
