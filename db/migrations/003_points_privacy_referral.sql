-- EchoNote: public/private visibility, integer points wallet, referral rewards & section pricing.
-- NOTE: SQLite ALTER TABLE ADD COLUMN does not support IF NOT EXISTS.
-- Before running ALTERs, check PRAGMA table_info(items) and PRAGMA table_info(users)
-- and execute ONLY the missing ADD COLUMN statements.

ALTER TABLE items ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private'));
ALTER TABLE items ADD COLUMN is_official INTEGER NOT NULL DEFAULT 0;
ALTER TABLE items ADD COLUMN price_points INTEGER NOT NULL DEFAULT 0;

ALTER TABLE users ADD COLUMN referral_code TEXT;
ALTER TABLE users ADD COLUMN referred_by_user_id INTEGER;
ALTER TABLE users ADD COLUMN welcome_granted INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code);
CREATE INDEX IF NOT EXISTS idx_items_visibility_status ON items(visibility, status);
CREATE INDEX IF NOT EXISTS idx_items_author_visibility ON items(author_id, visibility);

CREATE TABLE IF NOT EXISTS user_wallets (
  user_id INTEGER PRIMARY KEY,
  balance_points INTEGER NOT NULL DEFAULT 0,
  total_earned INTEGER NOT NULL DEFAULT 0,
  total_spent INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS point_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  delta_points INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  ref_key TEXT UNIQUE,
  meta TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_point_ledger_user ON point_ledger(user_id, id DESC);

CREATE TABLE IF NOT EXISTS user_unlocks (
  user_id INTEGER NOT NULL,
  item_slug TEXT NOT NULL,
  price_points INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, item_slug)
);
CREATE INDEX IF NOT EXISTS idx_user_unlocks_slug ON user_unlocks(item_slug);

CREATE TABLE IF NOT EXISTS section_pricing (
  section_key TEXT PRIMARY KEY,
  default_price_points INTEGER NOT NULL DEFAULT 0,
  official_only INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO section_pricing (section_key, default_price_points, official_only) VALUES
  ('skill', 0, 1), ('bot', 0, 1), ('mcp', 0, 1), ('prompt', 0, 1), ('tool', 0, 1);
