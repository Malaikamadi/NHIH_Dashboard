CREATE TABLE IF NOT EXISTS operations_support_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth_accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO operations_support_settings(singleton) VALUES(true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS operations_support_technicians (
  account_id uuid PRIMARY KEY REFERENCES auth_accounts(id)
);

CREATE TABLE IF NOT EXISTS operations_equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag text NOT NULL UNIQUE,
  label text NOT NULL,
  kind text NOT NULL,
  location text NOT NULL,
  holder uuid REFERENCES auth_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operations_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  reporter uuid NOT NULL REFERENCES auth_accounts(id),
  technician uuid REFERENCES auth_accounts(id),
  equipment uuid REFERENCES operations_equipment(id),
  title text NOT NULL,
  description text NOT NULL,
  priority text NOT NULL CHECK(priority IN ('Normal','High','Urgent')),
  status text NOT NULL DEFAULT 'Open' CHECK(status IN ('Open','In progress','Resolved')),
  opened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS operations_tickets_reporter_idx ON operations_tickets(reporter, opened_at DESC);
CREATE INDEX IF NOT EXISTS operations_tickets_equipment_idx ON operations_tickets(equipment, opened_at DESC);

CREATE TABLE IF NOT EXISTS operations_ticket_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket uuid NOT NULL REFERENCES operations_tickets(id),
  author uuid NOT NULL REFERENCES auth_accounts(id),
  technician uuid REFERENCES auth_accounts(id),
  status text NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS operations_ticket_events_ticket_idx ON operations_ticket_events(ticket,id);
