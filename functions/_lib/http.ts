export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((t): t is string => typeof t === 'string').map((t) => t.trim()).filter(Boolean).slice(0, 6).map((t) => t.slice(0, 20));
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parseTags(parsed);
    } catch {
      return raw.split(/[,，\s]+/).map((t) => t.trim()).filter(Boolean).slice(0, 6).map((t) => t.slice(0, 20));
    }
  }
  return [];
}

export function isAdminLogin(login: string | undefined, env: { ADMIN_GITHUB_LOGINS?: string }): boolean {
  if (!login || !env.ADMIN_GITHUB_LOGINS) return false;
  const admins = env.ADMIN_GITHUB_LOGINS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return admins.includes(login.toLowerCase());
}
