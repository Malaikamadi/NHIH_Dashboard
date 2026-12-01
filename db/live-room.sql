CREATE TABLE IF NOT EXISTS live_rooms (
 group_id uuid PRIMARY KEY REFERENCES auth_groups(id),
 id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 presenter uuid NOT NULL REFERENCES auth_accounts(id),
 document uuid, page integer NOT NULL DEFAULT 1, reviewing boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS live_attendance (
 room uuid REFERENCES live_rooms(id) ON DELETE CASCADE,
 account uuid REFERENCES auth_accounts(id),
 seen timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(room,account)
);
CREATE TABLE IF NOT EXISTS live_pages (
 room uuid REFERENCES live_rooms(id) ON DELETE CASCADE,
 document uuid NOT NULL, page integer NOT NULL, name text NOT NULL,
 mime text NOT NULL, bytes bytea NOT NULL,
 PRIMARY KEY(room,document,page)
);
CREATE TABLE IF NOT EXISTS live_comments (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 room uuid NOT NULL, document uuid NOT NULL, page integer NOT NULL,
 author uuid NOT NULL REFERENCES auth_accounts(id),
 body text NOT NULL,
 FOREIGN KEY(room,document,page) REFERENCES live_pages(room,document,page) ON DELETE CASCADE
);
