export interface Env {
  DB?: D1Database;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  ADMIN_GITHUB_LOGINS?: string;
}

export interface SessionPayload {
  uid: number;
  login: string;
  name?: string;
  avatar_url?: string;
  exp: number;
}
