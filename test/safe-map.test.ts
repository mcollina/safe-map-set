import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeMap } from '../src/index.ts';

test('basic set/get/has/delete/size', () => {
  const map = new SafeMap<number, string>();
  map.set(1, 'a').set(2, 'b');
  assert.equal(map.size, 2);
  assert.equal(map.get(1), 'a');
  assert.equal(map.get(3), undefined);
  assert.equal(map.has(2), true);
  assert.equal(map.has(3), false);
  assert.equal(map.delete(1), true);
  assert.equal(map.size, 1);
  assert.equal(map.delete(1), false);
});

test('distinct integers are distinct keys', () => {
  const map = new SafeMap<number, number>();
  for (let i = 0; i < 10_000; i++) map.set(i, i);
  assert.equal(map.size, 10_000);
  assert.equal(map.get(0), 0);
  assert.equal(map.get(9_999), 9_999);
});

test('integer and bigint keys do not merge', () => {
  const map = new SafeMap<unknown, number>();
  map.set(5, 1);
  map.set(5n, 2);
  assert.equal(map.get(5), 1);
  assert.equal(map.get(5n), 2);
  assert.equal(map.size, 2);
});

test('-0 and 0 are the same key', () => {
  const map = new SafeMap<number, string>();
  map.set(0, 'zero');
  map.set(-0, 'negative zero');
  assert.equal(map.get(0), 'negative zero');
  assert.equal(map.size, 1);
});

test('NaN is a single key', () => {
  const map = new SafeMap<number, string>();
  map.set(NaN, 'nan');
  assert.equal(map.get(NaN), 'nan');
  assert.equal(map.size, 1);
});

test('iteration yields original (decoded) integer keys', () => {
  const map = new SafeMap<number, number>();
  map.set(7, 70).set(8, 80);
  assert.deepEqual([...map.keys()].sort((a, b) => a - b), [7, 8]);
  assert.deepEqual([...map.values()].sort((a, b) => a - b), [70, 80]);
  assert.deepEqual(
    [...map.entries()].sort((a, b) => a[0] - b[0]),
    [[7, 70], [8, 80]],
  );
  assert.deepEqual([...map].sort((a, b) => a[0] - b[0]), [[7, 70], [8, 80]]);
});

test('non-integer keys pass through untouched', () => {
  const map = new SafeMap<unknown, number>();
  const str = 'str';
  const obj = { a: 1 };
  map.set(1.5, 1).set(str, 2).set(obj, 3).set(true, 4).set(null, 5);
  assert.equal(map.get(1.5), 1);
  assert.equal(map.get(str), 2);
  assert.equal(map.get(obj), 3);
  assert.equal(map.get(true), 4);
  assert.equal(map.get(null), 5);
  assert.equal(map.size, 5);
});

test('large integer keys (beyond 32-bit) are preserved exactly', () => {
  const map = new SafeMap<number, number>();
  const a = 2 ** 40;
  const b = 2 ** 40 + 1;
  map.set(a, 1);
  map.set(b, 2);
  assert.equal(map.get(a), 1);
  assert.equal(map.get(b), 2);
  assert.equal(map.size, 2);
});

test('SafeMap resists integer hash flooding at scale', () => {
  const map = new SafeMap<number, number>();
  const n = 100_000;
  // Keys that all share their low 15 bits (multiples of 2^15) - the classic
  // "one bucket" collision set for a power-of-two hash table.
  const keys = Array.from({ length: n }, (_, i) => (i + 1) * 0x8000);
  const start = performance.now();
  for (const k of keys) map.set(k, k);
  const build = performance.now() - start;
  assert.equal(map.size, n);
  for (const k of keys) assert.equal(map.get(k), k);
  // With the salt this is ~O(n); an unsalted Map with a colliding set is O(n^2).
  assert.ok(build < 2_000, `inserting ${n} colliding ints took ${build}ms`);
});

test('forEach visits decoded keys', () => {
  const map = new SafeMap<number, number>();
  map.set(3, 33).set(4, 44);
  const seen: Array<[number, number]> = [];
  map.forEach((v, k) => seen.push([k, v]));
  assert.deepEqual(seen.sort((a, b) => a[0] - b[0]), [[3, 33], [4, 44]]);
});
