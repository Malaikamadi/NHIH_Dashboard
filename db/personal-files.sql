CREATE TABLE IF NOT EXISTS personal_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth_accounts(id),
  name text NOT NULL,
  UNIQUE (owner_id, name),
  UNIQUE (owner_id, id)
);
CREATE TABLE IF NOT EXISTS personal_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth_accounts(id),
  folder_id uuid,
  name text NOT NULL,
  content bytea NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  FOREIGN KEY (owner_id, folder_id) REFERENCES personal_folders(owner_id, id)
);
CREATE INDEX IF NOT EXISTS personal_files_owner_idx ON personal_files(owner_id);
CREATE TABLE IF NOT EXISTS personal_file_shares (
  file_id uuid NOT NULL REFERENCES personal_files(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth_accounts(id),
  PRIMARY KEY(file_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS personal_file_shares_recipient_idx ON personal_file_shares(recipient_id);
