/**
 * The golden car (like the yellow jersey in cycling): the admin chooses a car number, and every
 * player's driver with that number drives the golden car, in single player and in multiplayer.
 * HTTP, shared by the Cloudflare worker and the Node server:
 *   GET  /golden  → {"num": 7} or {"num": null}
 *   POST /golden  body {"num": 7 | null}
 * No PIN: the admin page is hidden in the game, and the golden car is only looks.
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

/** Handle a POST body; returns [status, message, newNum]. */
export function goldenPost(body: string): [number, string, number | null | undefined] {
  let data: { num?: unknown };
  try {
    data = JSON.parse(body);
  } catch {
    return [400, 'bad request', undefined];
  }
  const num = parseGoldenNum(data.num);
  if (num === undefined) return [400, 'car number 2–99 or null', undefined];
  return [200, 'ok', num];
}
