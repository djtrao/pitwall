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

  it('stores a car number or nobody, refuses anything else', () => {
    expect(goldenPost('not json')[0]).toBe(400);
    expect(goldenPost(JSON.stringify({ num: 150 }))[0]).toBe(400);
    expect(goldenPost(JSON.stringify({ num: 7 }))).toEqual([200, 'ok', 7]);
    expect(goldenPost(JSON.stringify({ num: null }))).toEqual([200, 'ok', null]);
  });
});
