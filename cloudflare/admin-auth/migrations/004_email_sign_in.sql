CREATE TABLE IF NOT EXISTS admin_email_sign_in_tokens (
 token_hash TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 auth_version INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_email_sign_in_email_time ON admin_email_sign_in_tokens(email,created_at);
