/**
 * The golden car (like the yellow jersey in cycling): the admin chooses a car number, and every
 * player's driver with that number drives the golden car, in single player and in multiplayer.
 * HTTP, shared by the Cloudflare worker and the Node server:
 *   GET  /golden  → {"num": 7} or {"num": null}
 *   POST /golden  body {"pin": "...", "num": 7 | null}  (the PIN is a server secret, ADMIN_PIN)
 */
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

/** A valid car number (2–99) or null. */
export function parseGoldenNum(v: unknown): number | null | undefined {
  if (v === null) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 2 && n <= 99 ? n : undefined;
}

/** Compare two strings without leaking where they differ through timing. */
export function samePin(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Handle a POST body; returns [status, message, newNum]. */
export function goldenPost(body: string, adminPin: string | undefined): [number, string, number | null | undefined] {
  if (!adminPin) return [503, 'no admin PIN set on the server (ADMIN_PIN)', undefined];
  let data: { pin?: unknown; num?: unknown };
  try {
    data = JSON.parse(body);
  } catch {
    return [400, 'bad request', undefined];
  }
  if (typeof data.pin !== 'string' || !samePin(data.pin, adminPin)) return [403, 'wrong PIN', undefined];
  const num = parseGoldenNum(data.num);
  if (num === undefined) return [400, 'car number 2–99 or null', undefined];
  return [200, 'ok', num];
}
