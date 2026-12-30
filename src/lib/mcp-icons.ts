/**
 * Local official / vendor icons for the /mcps/ directory (M05–M73).
 * All assets live in public/icons/mcps/ (Simple Icons CC0 brand SVGs & official site favicons).
 * Entries without a distinct official icon (e.g. MarkItDown) fall back to geometric card-logo SVG.
 */

export const MCP_OFFICIAL_ICONS: Record<string, string> = {
  'ref-filesystem-allowed-dirs': '/icons/mcps/modelcontextprotocol.svg',
  'ref-everything-test-server': '/icons/mcps/modelcontextprotocol.svg',
  'ref-fetch-web-content': '/icons/mcps/modelcontextprotocol.svg',
  'ref-git-local-repo': '/icons/mcps/modelcontextprotocol.svg',
  'ref-memory-knowledge-graph': '/icons/mcps/modelcontextprotocol.svg',
  'ref-sequential-thinking': '/icons/mcps/modelcontextprotocol.svg',
  'ref-time-timezone': '/icons/mcps/modelcontextprotocol.svg',
  'context7-mcp': '/icons/mcps/upstash.svg',
  'deepwiki-mcp': '/icons/mcps/devin.ico',
  'github-mcp-remote': '/icons/mcps/github.svg',
  'gitlab-mcp-server': '/icons/mcps/gitlab.svg',
  'sentry-mcp-remote': '/icons/mcps/sentry.svg',
  'microsoft-azure-devops-mcp': '/icons/mcps/azure.ico',
  'github-mcp-docker-readonly': '/icons/mcps/github.svg',
  'vercel-next-devtools-mcp': '/icons/mcps/nextdotjs.svg',
  'shopify-dev-mcp': '/icons/mcps/shopify.svg',
  'aws-managed-mcp': '/icons/mcps/aws.ico',
  'microsoft-azure-mcp': '/icons/mcps/azure.ico',
  'cloudflare-api-mcp': '/icons/mcps/cloudflare.svg',
  'cloudflare-docs-mcp': '/icons/mcps/cloudflare.svg',
  'google-bigquery-mcp': '/icons/mcps/googlebigquery.svg',
  'google-developer-knowledge-mcp': '/icons/mcps/google.svg',
  'kubernetes-mcp-server': '/icons/mcps/kubernetes.svg',
  'hashicorp-terraform-mcp': '/icons/mcps/terraform.svg',
  'vercel-mcp': '/icons/mcps/vercel.svg',
  'aws-documentation-mcp': '/icons/mcps/aws.ico',
  'aws-iac-mcp': '/icons/mcps/aws.ico',
  'microsoft-azure-arm-mcp': '/icons/mcps/azure.ico',
  'cloudflare-browser-mcp': '/icons/mcps/cloudflare.svg',
  'docker-hub-mcp': '/icons/mcps/docker.svg',
  'google-analytics-mcp': '/icons/mcps/googleanalytics.svg',
  'google-cloud-logging-mcp': '/icons/mcps/googlecloud.svg',
  'google-cloud-monitoring-mcp': '/icons/mcps/googlecloud.svg',
  'google-cloud-run-mcp': '/icons/mcps/googlecloud.svg',
  'google-cloud-storage-mcp': '/icons/mcps/googlecloud.svg',
  'google-gke-mcp': '/icons/mcps/googlecloud.svg',
  'google-maps-grounding-mcp': '/icons/mcps/googlemaps.svg',
  'grafana-mcp': '/icons/mcps/grafana.svg',
  'microsoft-foundry-mcp': '/icons/mcps/azure.ico',
  'netlify-mcp': '/icons/mcps/netlify.svg',
  'mongodb-mcp-readonly': '/icons/mcps/mongodb.svg',
  'neon-mcp': '/icons/mcps/neon.svg',
  'supabase-mcp': '/icons/mcps/supabase.svg',
  'google-cloudsql-postgres-mcp': '/icons/mcps/postgresql.svg',
  'google-firestore-mcp': '/icons/mcps/googlecloud.svg',
  'google-mcp-toolbox': '/icons/mcps/googlecloud.svg',
  'prisma-mcp': '/icons/mcps/prisma.svg',
  'redis-mcp': '/icons/mcps/redis.svg',
  'atlassian-mcp-v2': '/icons/mcps/atlassian.svg',
  'linear-mcp-readonly': '/icons/mcps/linear.svg',
  'notion-mcp-remote': '/icons/mcps/notion.svg',
  'slack-mcp-server': '/icons/mcps/slack.png',
  'asana-mcp-v2': '/icons/mcps/asana.svg',
  'google-gemini-workspace-mcp': '/icons/mcps/googlegemini.svg',
  'monday-mcp': '/icons/mcps/monday.ico',
  'excalidraw-mcp': '/icons/mcps/excalidraw.svg',
  'figma-mcp-server': '/icons/mcps/figma.svg',
  'canva-mcp-server': '/icons/mcps/canva.ico',
  'brave-search-mcp': '/icons/mcps/brave.svg',
  'firecrawl-mcp-keyless': '/icons/mcps/firecrawl.ico',
  'playwright-mcp': '/icons/mcps/playwright.svg',
  'chrome-devtools-mcp': '/icons/mcps/googlechrome.svg',
  'exa-mcp': '/icons/mcps/exa.ico',
  'tavily-mcp': '/icons/mcps/tavily.ico',
  'huggingface-mcp': '/icons/mcps/huggingface.svg',
  'stripe-mcp': '/icons/mcps/stripe.svg',
  'echonote-self-mcp': '/icons/mcps/echonote.svg',
  'paypal-mcp': '/icons/mcps/paypal.svg',
};

export function resolveMcpOfficialIcon(slug: string | undefined): string {
  if (!slug) return '';
  return MCP_OFFICIAL_ICONS[String(slug)] || '';
}

export function renderMcpLogoHtml(slug: string | undefined, geometricFallbackHtml: string): string {
  const src = resolveMcpOfficialIcon(slug);
  if (!src) return geometricFallbackHtml;
  return `<img class="mcp-official-icon-img" src="${src}" alt="" loading="eager" decoding="async" />`;
}
