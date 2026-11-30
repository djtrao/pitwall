import { describe, expect, it } from 'vitest';
import { goldenPost, parseGoldenNum } from '../src/server/golden';

describe('golden car (admin)', () => {
  it('only accepts car numbers 2–99 or nobody', () => {
    expect(parseGoldenNum(7)).toBe(7);
    expect(parseGoldenNum('44')).toBe(44);
    expect(parseGoldenNum(null)).toBeNull();
    expect(parseGoldenNum(1)).toBeUndefined();
    expect(parseGoldenNum(100)).toBeUndefined();
    expect(parseGoldenNum('x')).toBeUndefined();
  });

  it('needs the right PIN, and a PIN set on the server', () => {
    expect(goldenPost(JSON.stringify({ pin: 'abc', num: 7 }), undefined)[0]).toBe(503);
    expect(goldenPost(JSON.stringify({ pin: 'abd', num: 7 }), 'abc')[0]).toBe(403);
    expect(goldenPost('not json', 'abc')[0]).toBe(400);
    expect(goldenPost(JSON.stringify({ pin: 'abc', num: 150 }), 'abc')[0]).toBe(400);
    expect(goldenPost(JSON.stringify({ pin: 'abc', num: 7 }), 'abc')).toEqual([200, 'ok', 7]);
    expect(goldenPost(JSON.stringify({ pin: 'abc', num: null }), 'abc')).toEqual([200, 'ok', null]);
  });
});
