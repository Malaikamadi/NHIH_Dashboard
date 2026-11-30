BEGIN;
CREATE TABLE IF NOT EXISTS staff_profiles (
 member_id text PRIMARY KEY,
 full_name text NOT NULL CHECK (length(trim(full_name)) BETWEEN 1 AND 200),
 job_title text NOT NULL,
 username text,
 staff_number text,
 department text NOT NULL DEFAULT '',
 phone text NOT NULL DEFAULT '',
 joined_on date,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_username_unique ON staff_profiles(lower(username)) WHERE username IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS staff_number_unique ON staff_profiles(staff_number) WHERE staff_number IS NOT NULL;
INSERT INTO staff_profiles(member_id,full_name,job_title)
SELECT id,name,role FROM members ON CONFLICT(member_id) DO NOTHING;
CREATE TABLE IF NOT EXISTS staff_presence_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 member_id text NOT NULL REFERENCES staff_profiles(member_id),
 status text NOT NULL CHECK(status IN ('at_hub','field_assignment','external_meeting','remote','leave','checked_out','unavailable')),
 destination text NOT NULL DEFAULT '',
 purpose text NOT NULL DEFAULT '',
 task_id text,
 expected_return_at timestamptz,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 recorded_by text NOT NULL DEFAULT 'shared_operator',
 CHECK(status NOT IN ('field_assignment','external_meeting') OR (length(trim(destination))>0 AND length(trim(purpose))>0)),
 CHECK(expected_return_at IS NULL OR expected_return_at >= recorded_at)
);
CREATE INDEX IF NOT EXISTS staff_presence_latest ON staff_presence_events(member_id,recorded_at DESC,id DESC);
CREATE TABLE IF NOT EXISTS staff_profile_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 member_id text NOT NULL REFERENCES staff_profiles(member_id),
 action text NOT NULL CHECK(action IN ('create','edit','deactivate','reactivate')),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 recorded_by text NOT NULL DEFAULT 'shared_operator'
);
COMMIT;
