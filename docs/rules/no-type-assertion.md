# no-type-assertion

No `as` or angle-bracket type assertions. Narrow or validate the value instead. `as const` is still allowed.

## Why

`as` silences the compiler instead of proving the type. If the value is not what you claimed, the bug shows up later, far from the cast.

## What to use instead

Pick by what you need:

- **The value's type is wider than you want.** Narrow it with a check TypeScript understands: `typeof`, `instanceof`, `in`, a discriminant field, or a type guard function.
- **The value comes from outside** (JSON, a request, storage). Validate it with a schema such as zod.
- **You only want to check that a literal matches a type.** Use `satisfies`. It does not change the inferred type, so it cannot replace a narrowing cast.

```typescript
// ✅ narrow
if (error instanceof TRPCClientError) showToast(error.message)

// ✅ validate
const user = z.object({ id: z.string() }).parse(input)

// ✅ check a literal
const config = { host: 'localhost', port: 8080 } satisfies ServerConfig

// ✅ const assertions are allowed
const TABS = ['library', 'tasks'] as const

// ❌ BAD
const user = JSON.parse(text) as User

// ❌ BAD — angle-bracket form
const config = <ServerConfig>{ host: 'localhost', port: 8080 }
```
