-- Cloudflare D1 schema for priyankainberlin OS (PIB-6, PIB-5, PIB-2)
-- Apply locally:  wrangler d1 execute priyanka-portfolio-db --local --file=worker/schema.sql
-- Apply remotely: wrangler d1 execute priyanka-portfolio-db --remote --file=worker/schema.sql

CREATE TABLE IF NOT EXISTS sections (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL DEFAULT 'main',
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sections_site_pos ON sections (site, position);

CREATE TABLE IF NOT EXISTS media_items (
  id TEXT PRIMARY KEY,
  section_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('video', 'photo')),
  media_key TEXT NOT NULL,
  poster_key TEXT,
  title TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  location_tag TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (section_id) REFERENCES sections (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_media_section_pos ON media_items (section_id, position);

CREATE TABLE IF NOT EXISTS site_reviews (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL DEFAULT 'main',
  page_path TEXT NOT NULL DEFAULT '/',
  section_id TEXT NOT NULL DEFAULT '',
  target_label TEXT NOT NULL DEFAULT '',
  x_pct REAL NOT NULL DEFAULT 50,
  y_pct REAL NOT NULL DEFAULT 50,
  note TEXT NOT NULL,
  device TEXT NOT NULL DEFAULT 'desktop',
  author_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  plane_issue_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_reviews_site_status ON site_reviews (site, status, created_at DESC);
