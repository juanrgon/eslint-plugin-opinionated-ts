import { RuleTester } from '@typescript-eslint/rule-tester'
import { describe, it, afterAll } from 'vitest'
import { strictArgs } from '../../src/rules/strict-args.js'

RuleTester.afterAll = afterAll
RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester()

// The stricter style checks the defaults leave off.
const strict = {
  requireObjectParam: true,
  allowDestructuring: false,
  allowOptional: false,
} as const

ruleTester.run('strict-args', strictArgs, {
  valid: [
    // Zero params is fine
    'function foo() { return 1 }',
    'const foo = () => 1',

    // Single args with inline type
    'function foo(args: { name: string }) { return args.name }',
    'const foo = (args: { id: number; name: string }) => args.id',
    'export function createUser(args: { name: string; email: string }) { return args }',

    // No type annotation (we don't enforce types, just validate shape if present)
    'function foo(args) { return args }',

    // `this` parameter should be ignored
    'function foo(this: Context, args: { id: string }) { return args.id }',
    'function foo(this: Window) { return this }',

    // Callbacks passed as arguments are skipped
    '[1, 2, 3].map((val) => val + 1)',
    '[1, 2, 3].filter((val, index) => index > 0)',
    'items.forEach((item) => console.log(item))',
    'promise.then((result) => result.data)',

    // Object property values are skipped (framework callbacks)
    'const obj = { onMutate(input) { return input } }',
    'const obj = { onChange: (e) => e.target.value }',

    // JSX expression containers are skipped
    { code: 'const x = <input onChange={(e) => e.target.value} />', languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
    // allowedNames option: React components may use `props`
    {
      code: 'function Button(props: { label: string }) { return props.label }',
      options: [{ allowedNames: ['args', 'props'] }],
    },
    // optionalAllowedFor: optional props are correct modeling for components
    {
      code: 'function Badge(props: { label: string; className?: string }) { return props.label }',
      options: [{ allowedNames: ['args', 'props'], allowOptional: false, optionalAllowedFor: ['props'] }],
    },
    // No allowedNames — any parameter name is accepted by default
    'const getSession = (ctx: { req: string; res: string }) => ctx.req',
    'function process(input: { data: string }) { return input.data }',

    // Defaults: one input cannot be passed in the wrong order, so its shape is free
    'function double(n: number) { return n * 2 }',
    'type Opts = { name: string }; function foo(args: Opts) { return args }',
    'function onSubmit(event: SubmitEvent) { return event }',
    'function foo(args: { name: string; age?: number }) { return args }',
    'function foo({ name }: { name: string }) { return name }',
    'const foo = ({ id, label }: { id: string; label?: string }) => id',
    'function foo([a, b]: [string, number]) { return a }',
    'function foo(n = 1) { return n }',
  ],
  invalid: [
    // Multiple params
    {
      code: 'function foo(a: string, b: number) { return a }',
      errors: [{ messageId: 'singleArg' }],
    },
    // Rest element
    {
      code: 'function foo(...args: string[]) { return args }',
      errors: [{ messageId: 'singleArg' }],
    },
    // `this` param + multiple real params should still error
    {
      code: 'function foo(this: Context, a: string, b: number) { return a }',
      errors: [{ messageId: 'singleArg' }],
    },
    // Destructuring stays allowed, but two inputs still error
    {
      code: 'const foo = ({ id }: { id: string }, label: string) => id',
      errors: [{ messageId: 'singleArg' }],
    },
    // Wrong param name — only enforced when allowedNames is provided
    {
      code: 'function foo(opts: { name: string }) { return opts.name }',
      options: [{ allowedNames: ['args'] }],
      errors: [{ messageId: 'argName' }],
    },

    // Strict options turn the style checks back on
    {
      code: 'function createUser(args: { name: string; isAdmin?: boolean }) { return args.name }',
      options: [{ allowedNames: ['args', 'props'], allowOptional: false, optionalAllowedFor: ['props'] }],
      errors: [{ messageId: 'noOptional' }],
    },
    {
      code: 'type Opts = { name: string }; function foo(args: Opts) { return args }',
      options: [strict],
      errors: [{ messageId: 'inlineType' }],
    },
    {
      code: 'function double(n: number) { return n * 2 }',
      options: [strict],
      errors: [{ messageId: 'inlineType' }],
    },
    {
      code: 'function foo(n = 1) { return n }',
      options: [strict],
      errors: [{ messageId: 'singleArg' }],
    },
    {
      code: 'function foo(args: { name: string; age?: number }) { return args }',
      options: [strict],
      errors: [{ messageId: 'noOptional' }],
    },
    {
      code: 'function foo({ name }: { name: string }) { return name }',
      options: [strict],
      errors: [{ messageId: 'noDestructure' }],
    },
    {
      code: 'const foo = ({ id }: { id: string }) => id',
      options: [strict],
      errors: [{ messageId: 'noDestructure' }],
    },
    {
      code: 'function foo([a, b]: [string, number]) { return a }',
      options: [strict],
      errors: [{ messageId: 'noDestructure' }],
    },
    // Destructuring allowed, optional properties still checked when asked
    {
      code: 'const foo = ({ id }: { id: string; label?: string }) => id',
      options: [{ allowOptional: false }],
      errors: [{ messageId: 'noOptional' }],
    },
    {
      code: 'type Ctx = { req: string }; function foo(ctx: Ctx) { return ctx.req }',
      options: [strict],
      errors: [{ messageId: 'inlineType' }],
    },
    {
      code: 'function foo(ctx: { req: string; res?: string }) { return ctx.req }',
      options: [strict],
      errors: [{ messageId: 'noOptional' }],
    },
  ],
})
