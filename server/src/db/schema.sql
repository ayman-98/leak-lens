-- LeakLens Authentication & Audit Metadata Schema
-- Stores user accounts and hashed login events only. Scanned code and secrets are never persisted.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  login_count INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);

CREATE TABLE IF NOT EXISTS login_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  logged_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_hash TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_login_events_logged_in_at ON login_events (logged_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_events_user_id ON login_events (user_id);

-- Scan History & Fingerprints (stores counts, HMAC-SHA256 fingerprints, and masked metadata only)
CREATE TABLE IF NOT EXISTS scan_history (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('zip', 'github', 'text')),
  project_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'truncated', 'failed')),
  critical_count INTEGER NOT NULL DEFAULT 0,
  high_count INTEGER NOT NULL DEFAULT 0,
  medium_count INTEGER NOT NULL DEFAULT 0,
  low_count INTEGER NOT NULL DEFAULT 0,
  total_findings INTEGER NOT NULL DEFAULT 0,
  risk_score INTEGER NOT NULL DEFAULT 0,
  files_scanned INTEGER NOT NULL DEFAULT 0,
  scan_history_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  commits_scanned INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_scan_history_user_created ON scan_history (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scan_history_user_project ON scan_history (user_id, project_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scan_history_created_at ON scan_history (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scan_history_project_name ON scan_history (project_name);

CREATE TABLE IF NOT EXISTS scan_fingerprints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id UUID NOT NULL REFERENCES scan_history(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  rule_name TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL,
  file_path TEXT NOT NULL,
  line INTEGER NOT NULL DEFAULT 1,
  masked_secret TEXT NOT NULL DEFAULT '',
  finding_status TEXT NOT NULL DEFAULT 'current'
);

CREATE INDEX IF NOT EXISTS idx_scan_fingerprints_scan_id ON scan_fingerprints (scan_id);
CREATE INDEX IF NOT EXISTS idx_scan_fingerprints_fingerprint ON scan_fingerprints (fingerprint);

-- Per-user, per-project finding dismissals (false positive or accepted risk)
CREATE TABLE IF NOT EXISTS finding_dismissals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_name TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('false_positive', 'accepted_risk')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, project_name, fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_finding_dismissals_user_project ON finding_dismissals (user_id, project_name);
CREATE INDEX IF NOT EXISTS idx_finding_dismissals_fingerprint ON finding_dismissals (fingerprint);
