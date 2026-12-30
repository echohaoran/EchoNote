-- Optional migration for per-item geometric card logo seed.
-- Safe for rows: non-null column with default '' so legacy rows fall back to slug-derived logos.
-- Note: SQLite does not support "ADD COLUMN IF NOT EXISTS"; Wrangler D1 migrations run each file once.
-- Do NOT run against remote D1 without Echo's approval.
ALTER TABLE items ADD COLUMN icon_seed TEXT NOT NULL DEFAULT '';
