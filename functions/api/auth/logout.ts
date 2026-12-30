import { json } from '../../_lib/http';
import { clearSessionCookie } from '../../_lib/auth';

export const onRequestPost: PagesFunction = async () => {
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
};
