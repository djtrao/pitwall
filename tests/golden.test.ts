import { describe, expect, it } from 'vitest';
import { goldenAnswer, goldenPost, parseGoldenNum, storedNums } from '../src/server/golden';
import { parseNumList } from '../src/net/golden';

describe('golden car (admin)', () => {
  it('only accepts car numbers 2–99 or nobody', () => {
    expect(parseGoldenNum(7)).toBe(7);
    expect(parseGoldenNum('44')).toBe(44);
    expect(parseGoldenNum(null)).toBeNull();
    expect(parseGoldenNum(1)).toBeUndefined();
    expect(parseGoldenNum(100)).toBeUndefined();
    expect(parseGoldenNum('x')).toBeUndefined();
  });

  it('stores a list of car numbers (empty = nobody), refuses anything else', () => {
    expect(goldenPost('not json')[0]).toBe(400);
    expect(goldenPost(JSON.stringify({ nums: [7, 150] }))[0]).toBe(400);
    expect(goldenPost(JSON.stringify({ nums: [7, 27, 7] }))).toEqual([200, 'ok', [7, 27]]);
    expect(goldenPost(JSON.stringify({ nums: [] }))).toEqual([200, 'ok', []]);
    expect(goldenPost(JSON.stringify({ nums: Array.from({ length: 13 }, (_, i) => i + 2) }))[0]).toBe(400);
    // the old single-number form still works
    expect(goldenPost(JSON.stringify({ num: 7 }))).toEqual([200, 'ok', [7]]);
    expect(goldenPost(JSON.stringify({ num: null }))).toEqual([200, 'ok', []]);
  });

  it('reads what older servers stored and answers older apps too', () => {
    expect(storedNums(7)).toEqual([7]);
    expect(storedNums(null)).toEqual([]);
    expect(storedNums(undefined)).toEqual([]);
    expect(storedNums([7, 44])).toEqual([7, 44]);
    expect(goldenAnswer([7, 44])).toEqual({ nums: [7, 44], num: 7 });
    expect(goldenAnswer([])).toEqual({ nums: [], num: null });
  });

  it('understands numbers typed on the admin page', () => {
    expect(parseNumList('7, 27 44')).toEqual([7, 27, 44]);
    expect(parseNumList('')).toEqual([]);
    expect(parseNumList('7, 100')).toBeNull();
  });
});
