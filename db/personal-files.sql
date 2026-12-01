BEGIN;
CREATE TABLE IF NOT EXISTS personal_folders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES auth_accounts(id),
 name text NOT NULL,
 UNIQUE (owner,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS personal_folders_name ON personal_folders(owner,lower(name));
CREATE TABLE IF NOT EXISTS personal_files (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL,
 folder uuid NOT NULL,
 name text NOT NULL,
 bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 10485760),
 uploaded_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner,folder) REFERENCES personal_folders(owner,id)
);
CREATE INDEX IF NOT EXISTS personal_files_folder ON personal_files(owner,folder);
COMMIT;
