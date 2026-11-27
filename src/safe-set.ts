import { SafeMap } from './safe-map.ts';

/**
 * A Set that resists hash-flooding (hash-DoS) on integer values.
 *
 * Backed by a {@link SafeMap}, so integer values are salted with an invertible
 * per-instance XOR and iteration yields the original values. Non-integer values
 * pass through unchanged.
 */
export class SafeSet<T> {
  #map: SafeMap<T, T>;

  constructor(iterable?: Iterable<T>) {
    this.#map = new SafeMap();
    if (iterable) {
      for (const value of iterable) this.add(value);
    }
  }

  get size(): number {
    return this.#map.size;
  }

  add(value: T): this {
    this.#map.set(value, value);
    return this;
  }

  has(value: T): boolean {
    return this.#map.has(value);
  }

  delete(value: T): boolean {
    return this.#map.delete(value);
  }

  clear(): void {
    this.#map.clear();
  }

  *values(): IterableIterator<T> {
    for (const value of this.#map.keys()) yield value;
  }

  *keys(): IterableIterator<T> {
    for (const value of this.#map.keys()) yield value;
  }

  *entries(): IterableIterator<[T, T]> {
    for (const value of this.#map.keys()) yield [value, value];
  }

  [Symbol.iterator](): IterableIterator<T> {
    return this.values();
  }

  forEach(callback: (value: T, value2: T, set: SafeSet<T>) => void, thisArg?: unknown): void {
    for (const value of this.values()) {
      callback.call(thisArg, value, value, this);
    }
  }
}
