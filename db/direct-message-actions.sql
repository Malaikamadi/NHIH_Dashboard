ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS reply_to bigint REFERENCES direct_messages(id);
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS forwarded boolean NOT NULL DEFAULT false;
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS deleted_by_sender boolean NOT NULL DEFAULT false;
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS deleted_by_recipient boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS direct_message_reactions (
 message_id bigint NOT NULL REFERENCES direct_messages(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES auth_accounts(id),
 emoji text NOT NULL,
 PRIMARY KEY(message_id,account_id)
);
