# safe-map-set

DoS-resistant `Map`/`Set` wrappers for Node.js that protect against **hash-flooding
(hash-DoS) on integer keys**.

## Why

V8 hashes integer keys with a fixed, public, **unseeded** function (`SmiHash32` /
`rapid_mix`, `GetSimpleHash`). An attacker can precompute a set of integers that all
land in the *same bucket* of a `Map`/`Set`'s internal hash table, turning ordinary
`set`/`get`/`has` operations into O(n²) / O(n) each. That is a main-thread denial of
service whenever untrusted integers (for example ids from a request body or a
`devalue.parse`) are put into a `Map` or `Set`.

String keys and object keys are already safe in V8 (strings use a seeded hash; objects
are hashed by identity). **Integer keys are the exposed vector.**

## How it works

`SafeMap` and `SafeSet` wrap a real `Map`/`Set`. For every **integer** number key they
apply an **invertible** per-instance XOR salt:

```
encode(key) = BigInt(key) ^ salt
```

- The salt is a random 64-bit value generated per instance.
- XOR with a non-zero constant is a **bijection**, so distinct integers stay distinct
  and the mapping is fully invertible.
- Because the salt is unknown to the attacker, the bucket assignment becomes
  unpredictable — the attacker can no longer precompute a colliding key set.
- XOR (not a hash) means the original key can always be recovered, so iteration returns
  the original integers.

All other key types (strings, non-integer numbers, `bigint`, objects, symbols,
booleans, `null`, `undefined`) are passed through to the underlying `Map`/`Set`
unchanged.

> **Scope:** integer keys are the protected vector. Non-integer `number` keys are not
> salted and still use V8's unseeded float-path hash.

## Usage

```js
import { SafeMap, SafeSet } from 'safe-map-set';

const seen = new SafeSet();
for (const id of untrustedIds) seen.add(id); // integers handled safely

const byId = new SafeMap();
byId.set(123, { name: 'x' });
byId.get(123); // { name: 'x' }
```

API mirrors the built-ins: `get`, `set`, `has`, `delete`, `clear`, `size`,
`keys()`, `values()`, `entries()`, `[Symbol.iterator]`, `forEach`.

## Requirements

Runs on Node.js 22.6+ using native TypeScript **type stripping** (no build step):

```
npm test
```

## Linting

Uses [neostandard](https://github.com/neostandard/neostandard) (ESLint, standard
style, TS-aware):

```
npm run lint
npm run lint:fix
```

## Releasing

Publishing is a tag-triggered GitHub Actions workflow (`.github/workflows/release.yml`).
To cut a release:

```sh
# 1. bump the version (the tag must match package.json)
npm version patch  # or minor / major

# 2. push the commit and the tag
git push --follow-tags
```

The workflow validates the tag matches `package.json`, runs `lint` + `build`
(type-check) + `test`, then runs `npm publish --provenance`.

> Ensure the repo has an `NPM_TOKEN` secret (a publish token with access to the
> `@mcollina` scope). Provenance requires npm 9.6+ and the `id-token` permission
> (already set in the workflow).
>
> The package publishes **TypeScript source** (the `src/**/*.ts` files) and is
> consumed via native type stripping — there is no compiled JS artifact.

## Security notes

- The salt is used **only** to defeat predictable bucket collisions. It is not a
  substitute for authentication/authorization, and it does not make a `Map`/`Set`s
  contents confidential.
- A long-lived `SafeMap` could in principle be probed to guess the salt via timing, but
  per-instance random salts make that impractical.

## License

MIT
