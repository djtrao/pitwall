/**
 * The golden car on this phone: asks the game server which car number has it (at the start, on
 * the main menu and before every race weekend), and remembers the last answer for when there is
 * no internet. Only player drivers can have it, never AI drivers.
 */
import { serverUrl } from './client';

const KEY = 'pitwall-golden';
let cached: number | null = read();

function read(): number | null {
  try {
    const v = localStorage.getItem(KEY);
    const n = v === null ? NaN : Number(v);
    return Number.isInteger(n) ? n : null;
  } catch {
    return null;
  }
}

/** HTTP address of the game server (from its ws:// / wss:// address). */
export function serverHttp(): string | null {
  const u = serverUrl();
  return u ? u.replace(/^ws/, 'http').replace(/\/+$/, '') : null;
}

/** The golden car number as last known (null = nobody). */
export const goldenNum = (): number | null => cached;

/** Is this car the golden one? */
export const isGolden = (c: { human?: boolean; num: number }): boolean => !!c.human && cached !== null && c.num === cached;

/** Ask the server (quietly; keeps the last answer if it cannot be reached). */
export async function refreshGolden(timeoutMs = 3000): Promise<number | null> {
  const base = serverHttp();
  if (!base) return cached;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    const r = await fetch(`${base}/golden`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (r.ok) {
      const { num } = (await r.json()) as { num: number | null };
      cached = Number.isInteger(num) ? num : null;
      try {
        if (cached === null) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, String(cached));
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* offline: keep the last answer */
  }
  return cached;
}

/** Admin: give the golden car to a car number (or nobody). Returns an error text or null. */
export async function setGolden(pin: string, num: number | null): Promise<string | null> {
  const base = serverHttp();
  if (!base) return 'no server';
  try {
    const r = await fetch(`${base}/golden`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ pin, num }) });
    const data = (await r.json()) as { num?: number | null; error?: string };
    if (!r.ok) return data.error ?? `error ${r.status}`;
    cached = data.num ?? null;
    try {
      if (cached === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(cached));
    } catch {
      /* ignore */
    }
    return null;
  } catch {
    return 'server not reachable';
  }
}
