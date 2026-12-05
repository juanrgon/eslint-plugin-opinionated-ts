# strict-args

A function with more than one input takes a single object parameter. Callers name each value, so they cannot pass two values in the wrong order.

A function with one input is left alone by default: one value cannot be out of order. Options turn on stricter style checks.

## Why

Two positional parameters of the same type are an easy bug: `move(from, to)` called as `move(to, from)` type-checks. An object parameter makes every call site self-documenting (`createUser({ name, email, isAdmin })`), and adding a field is never a breaking reorder.

## Examples

```typescript
// ✅ GOOD
export function createUser(args: { name: string; email: string; isAdmin: boolean }) {}

// ✅ GOOD — one input, any shape
function double(n: number) {}
function onSubmit(event: SubmitEvent) {}
function createUser({ name, email }: { name: string; email?: string }) {}

// ❌ BAD — positional parameters
export function createUser(name: string, email: string, isAdmin: boolean) {}

// ❌ BAD — rest parameter
export function log(...parts: string[]) {}
```

## Exemptions

Functions in **callback position** are exempt, because their signatures are dictated by the caller:

- arguments to a call: `[1, 2].map((value) => value + 1)`, `promise.then((result) => ...)`
- object-literal property values: `{ onSuccess: (data) => ... }`, ESLint visitor objects
- JSX expressions: `onChange={(e) => ...}`

The object-property exemption is intentionally broad: handler maps and returned visitor objects make a tighter check too noisy.

TypeScript `this` parameters are ignored.

## Options

```jsonc
{
  "opinionated-ts/strict-args": ["error", { "allowedNames": ["args", "props"] }]
}
```

- `allowedNames` (default: none, so any name is accepted). A list opts in to name enforcement for the single parameter, for example `["args", "props"]`.
- `requireObjectParam` (default `false`). When `true`, a single parameter must also be an object with an inline type: no primitives, no type references such as `CreateUserArgs`, no default values.
- `allowDestructuring` (default `true`). When `false`, `({ name }: { name: string })` is flagged; use `args.name` instead.
- `allowOptional` (default `true`). When `false`, optional properties in the parameter type are flagged.
- `optionalAllowedFor` (default `[]`). With `allowOptional: false`, parameter names whose properties may still be optional. Optionality is correct modeling for React props (`className?: string`).

The rule before 0.4.0 behaved like:

```jsonc
{
  "opinionated-ts/strict-args": ["error", {
    "allowedNames": ["args", "props"],
    "requireObjectParam": true,
    "allowDestructuring": false,
    "allowOptional": false,
    "optionalAllowedFor": ["props"]
  }]
}
```
