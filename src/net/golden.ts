/**
 * The golden cars on this phone: asks the game server which car numbers have one (at the start,
 * on the main menu and before every race weekend), and remembers the last answer for when there is
 * no internet. Only player drivers can have one, never AI drivers.
 */
import { serverUrl } from './client';

const KEY = 'pitwall-golden';
let cached: number[] = read();

/** Saved list (older versions saved a single number). */
function read(): number[] {
  try {
    const v = localStorage.getItem(KEY);
    if (v === null) return [];
    const parsed: unknown = JSON.parse(v);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.filter((n): n is number => Number.isInteger(n));
  } catch {
    return [];
  }
}

function remember(nums: number[]) {
  cached = nums;
  try {
    if (nums.length) localStorage.setItem(KEY, JSON.stringify(nums));
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** The list from a server answer ({nums: [...]}; older servers send only {num}). */
function fromAnswer(data: { nums?: unknown; num?: unknown }): number[] {
  if (Array.isArray(data.nums)) return data.nums.filter((n): n is number => Number.isInteger(n));
  return Number.isInteger(data.num) ? [data.num as number] : [];
}

/** HTTP address of the game server (from its ws:// / wss:// address). */
export function serverHttp(): string | null {
  const u = serverUrl();
  return u ? u.replace(/^ws/, 'http').replace(/\/+$/, '') : null;
}

/** The golden car numbers as last known (empty = nobody). */
export const goldenNums = (): number[] => cached;

/** Is this car a golden one? */
export const isGolden = (c: { human?: boolean; num: number }): boolean => !!c.human && cached.includes(c.num);

/** Ask the server (quietly; keeps the last answer if it cannot be reached). */
export async function refreshGolden(timeoutMs = 3000): Promise<number[]> {
  const base = serverHttp();
  if (!base) return cached;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    const r = await fetch(`${base}/golden`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (r.ok) remember(fromAnswer(await r.json()));
  } catch {
    /* offline: keep the last answer */
  }
  return cached;
}

/** Admin: give golden cars to these car numbers (empty = nobody). Returns an error text or null. */
export async function setGolden(nums: number[]): Promise<string | null> {
  const base = serverHttp();
  if (!base) return 'no server';
  try {
    const r = await fetch(`${base}/golden`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ nums }) });
    const data = (await r.json()) as { nums?: number[]; num?: number | null; error?: string };
    if (!r.ok) return data.error ?? `error ${r.status}`;
    remember(fromAnswer(data));
    return null;
  } catch {
    return 'server not reachable';
  }
}

/** Car numbers typed by the admin ("7, 27 44") → list, or null if something is not a number 2–99. */
export function parseNumList(text: string): number[] | null {
  const parts = text.split(/[^0-9]+/).filter(Boolean);
  const out: number[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 2 || n > 99) return null;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}
