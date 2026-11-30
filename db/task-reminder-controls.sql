BEGIN;
ALTER TABLE task_reminder_cycles ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
ALTER TABLE task_reminder_cycles ADD COLUMN IF NOT EXISTS manual_requested_at timestamptz;
CREATE TABLE IF NOT EXISTS task_reminder_control_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 generation bigint NOT NULL,
 action text NOT NULL CHECK(action IN ('pause','resume','send_now')),
 created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
