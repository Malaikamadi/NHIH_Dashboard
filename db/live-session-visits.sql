CREATE TABLE IF NOT EXISTS live_session_visits (
  room uuid NOT NULL REFERENCES live_rooms(id) ON DELETE CASCADE,
  account uuid NOT NULL REFERENCES auth_accounts(id),
  PRIMARY KEY(room,account)
);
INSERT INTO live_session_visits(room,account)
SELECT room,account FROM live_attendance ON CONFLICT DO NOTHING;
