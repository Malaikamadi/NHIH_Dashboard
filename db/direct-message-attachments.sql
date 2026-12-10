CREATE TABLE IF NOT EXISTS direct_message_uploads (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  content bytea NOT NULL
);
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS attachment_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE direct_messages DROP CONSTRAINT IF EXISTS direct_messages_body_check;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='direct_messages'::regclass AND conname='direct_messages_content_check') THEN
    ALTER TABLE direct_messages ADD CONSTRAINT direct_messages_content_check CHECK (
      length(trim(body)) <= 4000 AND (length(trim(body)) > 0 OR cardinality(attachment_ids) > 0)
    );
  END IF;
END $$;
