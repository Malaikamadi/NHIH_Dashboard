BEGIN;
CREATE TABLE IF NOT EXISTS workspace_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES auth_groups(id),
  owner_id uuid NOT NULL REFERENCES auth_accounts(id),
  title text NOT NULL,
  due_on date NOT NULL,
  status text NOT NULL DEFAULT 'To do' CHECK (status IN ('To do','In progress','Blocked','Done'))
);
CREATE INDEX IF NOT EXISTS workspace_tasks_group ON workspace_tasks(group_id, due_on);
CREATE INDEX IF NOT EXISTS workspace_tasks_owner ON workspace_tasks(owner_id, due_on);
CREATE TABLE IF NOT EXISTS workspace_task_updates (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id uuid NOT NULL REFERENCES workspace_tasks(id),
  author_id uuid NOT NULL REFERENCES auth_accounts(id),
  status text NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS workspace_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES auth_groups(id),
  author_id uuid NOT NULL REFERENCES auth_accounts(id),
  task_id uuid REFERENCES workspace_tasks(id),
  title text NOT NULL,
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workspace_documents_group ON workspace_documents(group_id, created_at DESC);
COMMIT;
