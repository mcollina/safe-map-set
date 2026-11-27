import { randomBytes } from 'node:crypto';

interface Entry<K, V> {
  key: K;
  value: V;
}

/** Generate a per-instance 64-bit salt. Guaranteed non-zero so the XOR is a bijection. */
function randomSalt(): bigint {
  const buf = randomBytes(8);
  let s = 0n;
  for (const b of buf) {
    s = (s << 8n) | BigInt(b);
  }
  return s === 0n ? 1n : s;
}

/**
 * A Map that resists hash-flooding (hash-DoS) on integer keys.
 *
 * V8 hashes integer keys with a fixed, public, unseeded function, so an attacker
 * can precompute integers that all land in the same bucket and force O(n^2)
 * insertion/lookup. SafeMap salts every *integer* key with an invertible per-instance
 * XOR before handing it to the underlying Map, which makes the bucket assignment
 * unpredictable to an attacker.
 *
 * - Only `number` keys that are integers are transformed.
 * - The encoding is invertible: `encode(k) = BigInt(k) ^ salt`, and XORing again
 *   recovers the original integer, so iteration returns the original keys.
 * - Every other key type (strings, non-integer numbers, bigint, object, symbol,
 *   boolean, null, undefined) is passed through unchanged. Strings are already
 *   seeded by V8 and objects are hashed by identity, so they need no salting.
 *
 * Scope note: non-integer `number` keys are not salted (they use V8's unseeded
 * float-path hash). Integer keys are the vector described in the report.
 */
export class SafeMap<K, V> {
  #map = new Map<unknown, Entry<K, V>>();
  #salt: bigint;

  constructor(iterable?: Iterable<readonly [K, V]>) {
    this.#salt = randomSalt();
    if (iterable) {
      for (const [k, v] of iterable) this.set(k, v);
    }
  }

  get size(): number {
    return this.#map.size;
  }

  #encode(key: K): unknown {
    if (typeof key === 'number' && Number.isInteger(key)) {
      return BigInt(key) ^ this.#salt;
    }
    return key;
  }

  get(key: K): V | undefined {
    return this.#map.get(this.#encode(key))?.value;
  }

  set(key: K, value: V): this {
    this.#map.set(this.#encode(key), { key, value });
    return this;
  }

  has(key: K): boolean {
    return this.#map.has(this.#encode(key));
  }

  delete(key: K): boolean {
    return this.#map.delete(this.#encode(key));
  }

  clear(): void {
    this.#map.clear();
  }

  *keys(): IterableIterator<K> {
    for (const entry of this.#map.values()) yield entry.key;
  }

  *values(): IterableIterator<V> {
    for (const entry of this.#map.values()) yield entry.value;
  }

  *entries(): IterableIterator<[K, V]> {
    for (const entry of this.#map.values()) yield [entry.key, entry.value];
  }

  [Symbol.iterator](): IterableIterator<[K, V]> {
    return this.entries();
  }

  forEach(callback: (value: V, key: K, map: SafeMap<K, V>) => void, thisArg?: unknown): void {
    for (const [key, value] of this.entries()) {
      callback.call(thisArg, value, key, this);
    }
  }
}
