import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeSet } from '../src/index.ts';

test('SafeSet basic add/has/delete/size', () => {
  const set = new SafeSet<number>();
  set.add(1).add(2).add(1);
  assert.equal(set.size, 2);
  assert.equal(set.has(1), true);
  assert.equal(set.has(3), false);
  assert.equal(set.delete(2), true);
  assert.equal(set.size, 1);
  assert.equal(set.delete(2), false);
});

test('SafeSet iteration yields original values', () => {
  const set = new SafeSet<number>();
  for (const v of [10, 20, 30]) set.add(v);
  assert.deepEqual([...set.values()].sort((a, b) => a - b), [10, 20, 30]);
  assert.deepEqual([...set].sort((a, b) => a - b), [10, 20, 30]);
});

test('SafeSet distinguishes integer and bigint values', () => {
  const set = new SafeSet<unknown>();
  set.add(5);
  set.add(5n);
  assert.equal(set.size, 2);
});

test('SafeSet constructed from an iterable', () => {
  const set = new SafeSet<number>([1, 2, 2, 3]);
  assert.equal(set.size, 3);
  assert.equal(set.has(2), true);
});

test('SafeSet resists integer hash flooding at scale', () => {
  const set = new SafeSet<number>();
  const n = 100_000;
  const values = Array.from({ length: n }, (_, i) => (i + 1) * 0x8000);
  const start = performance.now();
  for (const v of values) set.add(v);
  const build = performance.now() - start;
  assert.equal(set.size, n);
  for (const v of values) assert.equal(set.has(v), true);
  assert.ok(build < 2_000, `adding ${n} colliding ints took ${build}ms`);
});
