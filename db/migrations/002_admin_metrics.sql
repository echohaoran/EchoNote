-- Idempotent analytics tables for EchoNote /admin console (Asia/Shanghai day buckets, no IP/PII).
CREATE TABLE IF NOT EXISTS analytics_daily (
  day TEXT NOT NULL,
  metric_type TEXT NOT NULL,
  target_path TEXT NOT NULL,
  target_label TEXT NOT NULL DEFAULT '',
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (day, metric_type, target_path)
);

CREATE INDEX IF NOT EXISTS idx_analytics_daily_day_type ON analytics_daily(day, metric_type);
CREATE INDEX IF NOT EXISTS idx_analytics_daily_type_day ON analytics_daily(metric_type, day);
