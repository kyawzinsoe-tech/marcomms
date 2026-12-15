CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('super_admin','admin')), scope TEXT, group_id INTEGER,
  active INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at INTEGER NOT NULL,
  password_hash TEXT, password_salt TEXT, password_updated_at INTEGER,
  mfa_secret_encrypted TEXT, mfa_enabled_at INTEGER, mfa_last_step INTEGER NOT NULL DEFAULT -1
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL, device_type TEXT, browser TEXT, operating_system TEXT,
  last_seen_at INTEGER, mfa_verified_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_email ON admin_sessions(email);
CREATE TABLE IF NOT EXISTS admin_login_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, device_type TEXT NOT NULL,
  browser TEXT NOT NULL, operating_system TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_login_events_email ON admin_login_events(email,created_at);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT, actor_email TEXT NOT NULL,
  action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT, detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE TABLE IF NOT EXISTS security_rate_limits (
  limit_key TEXT PRIMARY KEY, window_started_at INTEGER NOT NULL, attempts INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_updated ON security_rate_limits(updated_at);
CREATE TABLE IF NOT EXISTS admin_password_recovery_tokens (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL,
  used_at INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recovery_email ON admin_password_recovery_tokens(email,created_at);
CREATE TABLE IF NOT EXISTS admin_mfa_challenges (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('setup','login')),
  expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mfa_challenge_email ON admin_mfa_challenges(email,expires_at);
CREATE TABLE IF NOT EXISTS admin_mfa_recovery_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, code_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL, used_at INTEGER, UNIQUE(email,code_hash)
);
CREATE TABLE IF NOT EXISTS admin_passkeys (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL, signature_counter INTEGER NOT NULL DEFAULT 0, transports TEXT NOT NULL DEFAULT '[]',
  device_type TEXT NOT NULL, backed_up INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
  last_used_at INTEGER, rp_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_passkeys_email_rp ON admin_passkeys(email,rp_id);
CREATE TABLE IF NOT EXISTS admin_webauthn_challenges (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('registration','login')),
  challenge TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_webauthn_expiry ON admin_webauthn_challenges(expires_at);
