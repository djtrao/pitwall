/**
 * The golden cars (like the yellow jersey in cycling): the admin chooses one or more car numbers,
 * and every player's driver with one of them drives a golden car, in single player and multiplayer.
 * HTTP, shared by the Cloudflare worker and the Node server:
 *   GET  /golden  → {"nums": [7, 27], "num": 7}   ("num" = the first one, for older app versions)
 *   POST /golden  body {"nums": [7, 27]}  (empty list = nobody; {"num": 7 | null} still works)
 * No PIN: the admin page is hidden in the game, and the golden car is only looks.
 */
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

/** At most this many golden cars. */
export const MAX_GOLDEN = 12;

/** A valid car number (2–99) or null. */
export function parseGoldenNum(v: unknown): number | null | undefined {
  if (v === null) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 2 && n <= 99 ? n : undefined;
}

/** A list of car numbers (2–99, no repeats, at most MAX_GOLDEN), or undefined if anything is wrong. */
export function parseGoldenNums(v: unknown): number[] | undefined {
  if (!Array.isArray(v) || v.length > MAX_GOLDEN) return undefined;
  const out: number[] = [];
  for (const x of v) {
    const n = parseGoldenNum(x);
    if (n === undefined || n === null) return undefined;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

/** What is stored (a list; older servers stored one number or null). */
export function storedNums(v: unknown): number[] {
  if (Array.isArray(v)) return parseGoldenNums(v) ?? [];
  const n = parseGoldenNum(v);
  return n === undefined || n === null ? [] : [n];
}

/** The GET answer. */
export const goldenAnswer = (nums: number[]) => ({ nums, num: nums[0] ?? null });

/** Handle a POST body; returns [status, message, new list]. */
export function goldenPost(body: string): [number, string, number[] | undefined] {
  let data: { nums?: unknown; num?: unknown };
  try {
    data = JSON.parse(body);
  } catch {
    return [400, 'bad request', undefined];
  }
  if ('nums' in data) {
    const nums = parseGoldenNums(data.nums);
    return nums ? [200, 'ok', nums] : [400, `car numbers 2–99, at most ${MAX_GOLDEN}`, undefined];
  }
  const num = parseGoldenNum(data.num);
  if (num === undefined) return [400, 'car number 2–99 or null', undefined];
  return [200, 'ok', num === null ? [] : [num]];
}
