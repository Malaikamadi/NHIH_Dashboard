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

-- Existing folders and uploads remain in their owner's personal workspace.
ALTER TABLE personal_folders ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES auth_groups(id);
ALTER TABLE personal_folders ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES personal_folders(id);
ALTER TABLE personal_folders ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE personal_folders ADD COLUMN IF NOT EXISTS shared_with_everyone boolean NOT NULL DEFAULT false;
ALTER TABLE personal_files ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES auth_groups(id);
ALTER TABLE personal_files ADD COLUMN IF NOT EXISTS shared_with_everyone boolean NOT NULL DEFAULT false;

ALTER TABLE personal_folders DROP CONSTRAINT IF EXISTS personal_folders_owner_id_name_key;
ALTER TABLE personal_files DROP CONSTRAINT IF EXISTS personal_files_owner_id_folder_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='personal_files'::regclass AND conname='personal_files_workspace_folder_fkey') THEN
    ALTER TABLE personal_files ADD CONSTRAINT personal_files_workspace_folder_fkey
      FOREIGN KEY (folder_id) REFERENCES personal_folders(id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS personal_folder_names ON personal_folders
  (owner_id, (COALESCE(parent_id,'00000000-0000-0000-0000-000000000000')), name)
  WHERE group_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS team_folder_names ON personal_folders
  (group_id, (COALESCE(parent_id,'00000000-0000-0000-0000-000000000000')), name)
  WHERE group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS workspace_folders_group_idx ON personal_folders(group_id);
CREATE INDEX IF NOT EXISTS workspace_folders_parent_idx ON personal_folders(parent_id);
CREATE INDEX IF NOT EXISTS workspace_files_group_idx ON personal_files(group_id);
CREATE INDEX IF NOT EXISTS workspace_files_folder_idx ON personal_files(folder_id);

CREATE TABLE IF NOT EXISTS personal_folder_shares (
  folder_id uuid NOT NULL REFERENCES personal_folders(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth_accounts(id),
  PRIMARY KEY(folder_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS personal_folder_shares_recipient_idx ON personal_folder_shares(recipient_id);
