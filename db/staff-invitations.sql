BEGIN;
CREATE TABLE IF NOT EXISTS auth_invitations (
 id uuid PRIMARY KEY,
 member_id text NOT NULL REFERENCES staff_profiles(member_id),
 email text NOT NULL CHECK(length(email) BETWEEN 3 AND 254),
 token_hash text NOT NULL UNIQUE,
 roles text[] NOT NULL CHECK(cardinality(roles)>0 AND roles <@ ARRAY['super_admin','operations_manager','program_lead','staff','executive_viewer']::text[]),
 group_id uuid NOT NULL REFERENCES auth_groups(id),
 created_by uuid NOT NULL REFERENCES auth_accounts(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 consumed_at timestamptz,
 revoked_at timestamptz,
 CHECK(expires_at>created_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_invitation_pending_member ON auth_invitations(member_id) WHERE consumed_at IS NULL AND revoked_at IS NULL;
COMMIT;
