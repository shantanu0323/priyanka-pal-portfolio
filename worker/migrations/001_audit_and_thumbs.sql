-- Migration: add audit_logs table + gallery thumb_key column
-- Apply remotely: wrangler d1 execute priyanka-portfolio-db --remote --file=worker/migrations/001_audit_and_thumbs.sql

ALTER TABLE gallery_items ADD COLUMN thumb_key TEXT;

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL DEFAULT 'main',
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  before_json TEXT,
  after_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_site_created ON audit_logs (site, created_at DESC);
