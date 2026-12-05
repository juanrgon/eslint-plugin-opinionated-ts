import type { TSESTree } from '@typescript-eslint/utils'
import { AST_NODE_TYPES } from '@typescript-eslint/utils'
import { createRule } from '../create-rule.js'

function isThisParameter(args: { param: TSESTree.Parameter }) {
  return (
    args.param.type === AST_NODE_TYPES.Identifier && args.param.name === 'this'
  )
}

// Functions in callback position are exempt: their signatures are dictated by
// the caller (array methods, promise chains, event handlers, ESLint visitors,
// option objects). This intentionally includes every function used as an
// object-literal property value — handler maps and returned visitor objects
// make a tighter check too noisy.
function isCallbackPosition(args: { node: TSESTree.Node }) {
  const parent = args.node.parent
  if (!parent) return false

  // Direct call argument: .map(x => x), .then(x => x)
  if (parent.type === AST_NODE_TYPES.CallExpression) return true

  // Object property value: { onMutate(input) {...} }
  if (parent.type === AST_NODE_TYPES.Property) return true

  // JSX expression: onChange={(e) => ...}
  if (parent.type === AST_NODE_TYPES.JSXExpressionContainer) return true

  return false
}

type StrictArgsOptions = {
  // When omitted, any parameter name is accepted; providing a list opts in
  // to name enforcement.
  allowedNames?: string[]
  // The defaults flag only what causes bugs: two or more positional
  // parameters, which callers can pass in the wrong order. Each flag below
  // turns a stricter style check back on.
  requireObjectParam?: boolean
  allowDestructuring?: boolean
  allowOptional?: boolean
  // With allowOptional: false, parameter names whose properties may still be
  // optional (for example React `props`).
  optionalAllowedFor?: string[]
}

export const strictArgs = createRule<[StrictArgsOptions], 'singleArg' | 'argName' | 'inlineType' | 'noOptional' | 'noDestructure'>({
  name: 'strict-args',
  defaultOptions: [
    {
      requireObjectParam: false,
      allowDestructuring: true,
      allowOptional: true,
      optionalAllowedFor: [],
    },
  ],
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require functions with more than one input to take a single object parameter',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowedNames: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
          },
          requireObjectParam: { type: 'boolean' },
          allowDestructuring: { type: 'boolean' },
          allowOptional: { type: 'boolean' },
          optionalAllowedFor: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      singleArg:
        'Functions with parameters must use a single object parameter.',
      argName: 'The parameter must be named {{allowed}}.',
      inlineType:
        'The parameter must have an inline object type annotation (not a type reference).',
      noOptional:
        'Properties in the `{{name}}` type must not be optional. Make all properties required.',
      noDestructure:
        'Do not destructure function parameters. Use `args.property` instead.',
    },
  },
  create(context, [options]) {
    const allowedNames = options.allowedNames
    const requireObjectParam = options.requireObjectParam ?? false
    const allowDestructuring = options.allowDestructuring ?? true
    const allowOptional = options.allowOptional ?? true
    const optionalAllowedFor = options.optionalAllowedFor ?? []

    function check(args: { params: TSESTree.Parameter[] }) {
      const params = args.params.filter(
        (param) => !isThisParameter({ param }),
      )

      if (params.length === 0) return
      if (params.length > 1) {
        context.report({ node: params[1]!, messageId: 'singleArg' })
        return
      }

      const param = params[0]!

      if (param.type === AST_NODE_TYPES.RestElement) {
        context.report({ node: param, messageId: 'singleArg' })
        return
      }

      if (
        param.type === AST_NODE_TYPES.ObjectPattern ||
        param.type === AST_NODE_TYPES.ArrayPattern
      ) {
        if (!allowDestructuring) {
          context.report({ node: param, messageId: 'noDestructure' })
          return
        }
        checkOptional({ typeAnnotation: param.typeAnnotation, name: 'args' })
        return
      }

      if (param.type !== AST_NODE_TYPES.Identifier) {
        // A default value (`a = 1`) is a positional parameter in disguise
        // only when it must be an object; one input is fine otherwise.
        if (requireObjectParam) {
          context.report({ node: param, messageId: 'singleArg' })
        }
        return
      }

      if (allowedNames && !allowedNames.includes(param.name)) {
        context.report({
          node: param,
          messageId: 'argName',
          data: { allowed: allowedNames.map((n) => `\`${n}\``).join(' or ') },
        })
        return
      }

      const typeAnnotation = param.typeAnnotation
      if (!typeAnnotation) {
        return
      }

      const typeNode = typeAnnotation.typeAnnotation
      if (typeNode.type !== AST_NODE_TYPES.TSTypeLiteral) {
        // One input of any type cannot be passed in the wrong order.
        if (requireObjectParam) {
          context.report({ node: typeNode, messageId: 'inlineType' })
        }
        return
      }

      checkOptional({ typeAnnotation, name: param.name })
    }

    function checkOptional(args: {
      typeAnnotation: TSESTree.TSTypeAnnotation | undefined
      name: string
    }) {
      if (allowOptional) return
      const typeNode = args.typeAnnotation?.typeAnnotation
      if (typeNode?.type !== AST_NODE_TYPES.TSTypeLiteral) return

      // Optionality is correct modeling for React props (`className?`), but a
      // hidden decision for function args — configurable per parameter name.
      if (optionalAllowedFor.includes(args.name)) return

      for (const member of typeNode.members) {
        if (
          member.type === AST_NODE_TYPES.TSPropertySignature &&
          member.optional
        ) {
          context.report({
            node: member,
            messageId: 'noOptional',
            data: { name: args.name },
          })
        }
      }
    }

    return {
      FunctionDeclaration(node) {
        check({ params: node.params })
      },
      ArrowFunctionExpression(node) {
        if (isCallbackPosition({ node })) return
        check({ params: node.params })
      },
      FunctionExpression(node) {
        if (isCallbackPosition({ node })) return
        check({ params: node.params })
      },
    }
  },
})
