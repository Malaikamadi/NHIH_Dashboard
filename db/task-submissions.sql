-- Operational tasks are snapshot-managed. Keep their durable logical IDs here.
CREATE TABLE IF NOT EXISTS task_reference_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id text NOT NULL,
  added_by uuid NOT NULL REFERENCES auth_accounts(id),
  source_file uuid NOT NULL,
  name text NOT NULL,
  content bytea NOT NULL,
  UNIQUE (task_id, source_file)
);
CREATE TABLE IF NOT EXISTS task_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id text NOT NULL,
  assignee uuid NOT NULL REFERENCES auth_accounts(id),
  reviewer uuid NOT NULL REFERENCES auth_accounts(id),
  name text NOT NULL,
  content bytea NOT NULL,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'awaiting_review' CHECK (status IN ('awaiting_review','changes_requested','approved')),
  review_note text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  CHECK (assignee <> reviewer)
);
CREATE INDEX IF NOT EXISTS task_submissions_assignee_idx ON task_submissions (task_id, assignee, submitted_at DESC);
CREATE INDEX IF NOT EXISTS task_submissions_reviewer_idx ON task_submissions (reviewer, submitted_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS task_submissions_pending_idx ON task_submissions (task_id, assignee) WHERE status='awaiting_review';
