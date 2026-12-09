CREATE TABLE IF NOT EXISTS staff_account_details (
  account_id uuid PRIMARY KEY REFERENCES auth_accounts(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  about text NOT NULL DEFAULT '',
  avatar bytea
);
