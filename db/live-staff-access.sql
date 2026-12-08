ALTER TABLE live_rooms ALTER COLUMN group_id DROP NOT NULL;
CREATE TABLE IF NOT EXISTS live_invitations (
  room uuid NOT NULL REFERENCES live_rooms(id) ON DELETE CASCADE,
  recipient uuid NOT NULL REFERENCES auth_accounts(id),
  invited_by uuid NOT NULL REFERENCES auth_accounts(id),
  invited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(room,recipient)
);
CREATE INDEX IF NOT EXISTS live_invitations_recipient_idx ON live_invitations(recipient);
