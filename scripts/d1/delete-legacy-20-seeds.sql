-- EchoNote legacy 20 seed presets cleanup (preview-only until Echo explicitly approves production execution).
-- Deletes ONLY the exact 20 (slug, type) legacy rows. Never touches the 1,040 new entries or user submissions.
-- Explicit transactions are omitted because Cloudflare remote D1 API rejects them.
-- NEVER run against remote D1 without Echo's explicit approval and a fresh D1 backup.

DELETE FROM items
WHERE
  (slug = 'maowbot-cat-companion-preset' AND type = 'bot')
  OR (slug = 'openclaw-repo-guardian-preset' AND type = 'bot')
  OR (slug = 'sql-performance-tuner-bot' AND type = 'bot')
  OR (slug = 'product-socratic-coach-bot' AND type = 'bot')
  OR (slug = 'frontend-three-aspect-qa-skill' AND type = 'skill')
  OR (slug = 'tech-blog-seo-publish-skill' AND type = 'skill')
  OR (slug = 'pr-arch-security-review-skill' AND type = 'skill')
  OR (slug = 'linux-root-cause-debug-skill' AND type = 'skill')
  OR (slug = 'wrangler-d1-migrate-helper' AND type = 'tool')
  OR (slug = 'github-oauth-curl-tester' AND type = 'tool')
  OR (slug = 'mac-port-kill-safe' AND type = 'tool')
  OR (slug = 'json-diff-and-format-snippets' AND type = 'tool')
  OR (slug = 'mcp-filesystem-safe-dir' AND type = 'mcp')
  OR (slug = 'mcp-fetch-and-memory' AND type = 'mcp')
  OR (slug = 'mcp-git-repo-inspector' AND type = 'mcp')
  OR (slug = 'mcp-sequential-thinking' AND type = 'mcp')
  OR (slug = 'code-review-senior-checklist' AND type = 'prompt')
  OR (slug = 'tech-blog-humanizer-zh' AND type = 'prompt')
  OR (slug = 'regex-and-shell-builder' AND type = 'prompt')
  OR (slug = 'prd-to-tech-spec' AND type = 'prompt');

-- Verification queries (run separately after backup & execution):
-- SELECT type, COUNT(*) AS count FROM items WHERE status = 'approved' GROUP BY type ORDER BY type;
-- Expected seed/catalog counts (excluding extra community rows): bot 112, mcp 69, skill 859, tool 0, prompt 0.
