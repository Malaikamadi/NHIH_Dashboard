BEGIN;
CREATE TABLE IF NOT EXISTS auth_accounts (
 id uuid PRIMARY KEY,
 member_id text NOT NULL UNIQUE REFERENCES staff_profiles(member_id),
 username text NOT NULL CHECK (length(trim(username)) BETWEEN 3 AND 100),
 password_hash text NOT NULL,
 enabled boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_username_unique ON auth_accounts(lower(username));
CREATE TABLE IF NOT EXISTS auth_account_roles (
 account_id uuid NOT NULL REFERENCES auth_accounts(id) ON DELETE CASCADE,
 role text NOT NULL CHECK (role IN ('super_admin','operations_manager','program_lead','staff','executive_viewer')),
 PRIMARY KEY(account_id,role)
);
CREATE TABLE IF NOT EXISTS auth_sessions (
 token_hash text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES auth_accounts(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 CHECK(expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS auth_sessions_account ON auth_sessions(account_id);
CREATE TABLE IF NOT EXISTS auth_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid REFERENCES auth_accounts(id),
 action text NOT NULL,
 target_type text NOT NULL,
 target_id text,
 occurred_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
