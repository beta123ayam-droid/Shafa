// Token bertanda tangan HMAC (sesi upload dan tanda terima tiap bagian).
import { createHmac, timingSafeEqual } from 'crypto';

const secret = () => process.env.SESSION_SECRET || '';
const mac = (text) => createHmac('sha256', secret()).update(text).digest('base64url');

export function signObject(obj) {
  const body = Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${body}.${mac(body)}`;
}

export function verifyObject(token) {
  if (typeof token !== 'string' || !secret()) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    return null;
  }
}
