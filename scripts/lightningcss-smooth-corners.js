
import { transform } from 'lightningcss'

const DEFAULT_OPTIONS = Object.freeze({
  auto: true,
  autoMinSize: 5,
  scale: 1.715,
  rootFontSize: 16,
  vars: {},
  props: /^--radius(?:-|$)/,
})

const RADIUS_PROPERTY = /^border(?:-[a-z]+)*-radius$/
const SIZE_PROPERTIES = new Set([
  'width',
  'height',
  'inline-size',
  'block-size',
])

const CSS_WIDE_KEYWORD =
  /^(inherit|initial|unset|revert|revert-layer)$/i

const SIMPLE_LENGTH =
  /^(\d*\.?\d+)([a-z]+|%)?$/i

const SUPPORTS_CONDITION = {
  type: 'declaration',
  propertyId: {
    property: 'corner-shape',
  },
  value: 'squircle',
}

/**
 * Returns the CSS property name regardless of its AST representation.
 */
function propertyName(declaration) {
  switch (declaration.property) {
    case 'custom':
      return declaration.value.name

    case 'unparsed':
      return declaration.value.propertyId.property

    default:
      return declaration.property
  }
}

/**
 * Delegates CSS value serialization to Lightning CSS.
 * Avoids maintaining a parallel CSS serializer.
 */
function createValueReader() {
  const cache = new Map()

  return function readValue(declaration) {
    const key = JSON.stringify(declaration)

    if (cache.has(key)) {
      return cache.get(key)
    }

    const result = transform({
      filename: 'smooth-corners-value.css',
      code: Buffer.from('.__sc {}'),
      minify: false,

      visitor: {
        Rule: {
          style(rule) {
            return {
              ...rule,
              value: {
                ...rule.value,
                declarations: {
                  declarations: [declaration],
                  importantDeclarations: [],
                },
              },
            }
          },
        },
      },
    })

    const css = Buffer.from(result.code).toString()
    const start = css.indexOf(':')
    const end = css.lastIndexOf('}')

    const value =
      start === -1 || end === -1
        ? ''
        : css
            .slice(start + 1, end)
            .trim()
            .replace(/;\s*$/, '')

    cache.set(key, value)

    return value
  }
}

/**
 * Splits a radius shorthand without breaking CSS functions.
 *
 * Examples:
 *   4px 8px
 *   var(--radius) / 12px
 *   calc(1rem + 2px) 8px
 */
function splitRadius(value) {
  const parts = []
  let token = ''
  let depth = 0
  let quote = null

  function flush() {
    if (token.trim()) {
      parts.push(token.trim())
    }

    token = ''
  }

  for (let index = 0; index < value.length; index++) {
    const char = value[index]

    if (char === '\\') {
      token += char + (value[++index] ?? '')
      continue
    }

    if (quote) {
      token += char

      if (char === quote) quote = null
      continue
    }

    if (char === '"' || char === "'") {
      quote = char
      token += char
      continue
    }

    if (char === '(') depth++
    if (char === ')') depth--

    if (depth === 0 && char === '/') {
      flush()
      parts.push('/')
      continue
    }

    if (depth === 0 && /\s/.test(char)) {
      flush()
      continue
    }

    token += char
  }

  flush()

  return parts
}

/**
 * Resolves simple variables for classification only.
 * The original CSS expression remains untouched.
 */
function resolveVariables(value, vars, depth = 0) {
  if (depth >= 8) return value

  const resolved = value.replace(
    /var\(\s*(--[\w-]+)\s*\)/g,
    (original, name) => vars[name] ?? original,
  )

  return resolved === value
    ? value
    : resolveVariables(resolved, vars, depth + 1)
}

function toPixels(value, options) {
  const match = value.trim().match(SIMPLE_LENGTH)

  if (!match) return undefined

  const number = Number(match[1])
  const unit = match[2]?.toLowerCase()

  if (!unit) return number === 0 ? 0 : undefined
  if (unit === 'px') return number

  if (unit === 'rem' || unit === 'em') {
    return number * options.rootFontSize
  }

  return undefined
}

function radiusPixels(value, options) {
  const resolved = resolveVariables(value, options.vars)

  const values = splitRadius(resolved)
    .filter(part => part !== '/')
    .map(part => toPixels(part, options))

  if (
    values.length === 0 ||
    values.some(value => value === undefined)
  ) {
    return undefined
  }

  return Math.max(...values)
}

/**
 * Preserves circles and oversized pill radii.
 */
function isCircle(value) {
  if (/\binfinity\b/i.test(value)) return true

  return splitRadius(value).some(part => {
    const match = part.match(SIMPLE_LENGTH)

    if (!match) return false

    const number = Number(match[1])
    const unit = match[2]

    return (
      (unit === '%' && number >= 50) ||
      (unit === 'px' && number >= 9999)
    )
  })
}

function isPill(value, sizes, options) {
  const radius = radiusPixels(value, options)

  if (radius === undefined) return false

  return sizes.some(size => {
    const resolved = resolveVariables(size, options.vars)
    const pixels = toPixels(resolved, options)

    return (
      pixels !== undefined &&
      radius * options.scale * 2 > pixels
    )
  })
}

function isTooSmall(value, options) {
  const pixels = radiusPixels(value, options)

  return (
    pixels !== undefined &&
    pixels < options.autoMinSize
  )
}

function round(value) {
  return Math.round(value * 1000) / 1000
}

/**
 * Scales a single radius component.
 * Variables and CSS math are evaluated by the browser.
 */
function scaleComponent(value, options) {
  if (value === '/' || value === '0') {
    return value
  }

  const match = value.match(SIMPLE_LENGTH)

  if (match) {
    const number = Number(match[1])
    const unit = match[2] ?? ''

    if (number === 0) return value
    if (!unit) return undefined

    return `${round(number * options.scale)}${unit}`
  }

  if (/^(var|calc|min|max|clamp)\(/i.test(value)) {
    return `calc(${value} * ${options.scale})`
  }

  return undefined
}

function scaleRadius(value, options) {
  if (
    !value ||
    CSS_WIDE_KEYWORD.test(value) ||
    isCircle(value)
  ) {
    return value
  }

  const parts = splitRadius(value)
  const scaled = parts.map(part =>
    scaleComponent(part, options),
  )

  if (scaled.some(part => part === undefined)) {
    return value
  }

  return scaled.join(' ')
}

function raw(property, value) {
  return {
    property,
    raw: value,
  }
}

function chooseShape(value, sizes, options) {
  const resolved = resolveVariables(value, options.vars)

  if (CSS_WIDE_KEYWORD.test(value)) {
    return value
  }

  if (
    isCircle(resolved) ||
    isPill(resolved, sizes, options) ||
    isTooSmall(resolved, options)
  ) {
    return 'round'
  }

  return 'squircle'
}

/**
 * Builds enhanced declarations without changing the fallback.
 */
function enhanceDeclarations(
  declarations,
  context,
  options,
  readValue,
) {
  const enhanced = []

  for (const declaration of declarations) {
    const property = propertyName(declaration)

    if (!RADIUS_PROPERTY.test(property)) continue

    const value = readValue(declaration)

    if (!value) continue

    const shape =
      context.explicitShape ??
      (options.auto
        ? chooseShape(value, context.sizes, options)
        : null)

    if (!shape) continue

    if (!context.explicitShape) {
      enhanced.push(raw('corner-shape', shape))
    }

    if (shape !== 'squircle') continue

    const scaled = scaleRadius(value, options)

    if (scaled !== value) {
      enhanced.push(raw(property, scaled))
    }
  }

  return enhanced
}

/**
 * Reads the declarations that influence shape selection.
 */
function createRuleContext(rule, readValue) {
  const declarations = [
    ...(rule.value.declarations?.declarations ?? []),
    ...(rule.value.declarations?.importantDeclarations ?? []),
  ]

  const context = {
    explicitShape: null,
    sizes: [],
  }

  for (const declaration of declarations) {
    const property = propertyName(declaration)

    if (property === 'corner-shape') {
      context.explicitShape = readValue(declaration)
    }

    if (SIZE_PROPERTIES.has(property)) {
      context.sizes.push(readValue(declaration))
    }
  }

  return context
}

function containsCornerShapeCondition(condition) {
  return JSON.stringify(condition).includes('corner-shape')
}

/**
 * Creates a Lightning CSS visitor that progressively enhances
 * conventional border radii with native squircle corners.
 */
export default function smoothCorners(userOptions = {}) {
  const options = {
    ...DEFAULT_OPTIONS,
    ...userOptions,
  }

  const readValue = createValueReader()
  const supportsStack = []

  if (!Number.isFinite(options.scale) || options.scale <= 0) {
    throw new TypeError('scale must be a positive number')
  }

  return {
    Rule: {
      supports(rule) {
        supportsStack.push(
          containsCornerShapeCondition(rule.value.condition),
        )
      },
    },

    RuleExit: {
      supports() {
        supportsStack.pop()
      },

      style(rule) {
        if (supportsStack.some(Boolean)) return

        const block = rule.value.declarations

        if (!block) return

        const context = createRuleContext(rule, readValue)

        const declarations = enhanceDeclarations(
          block.declarations ?? [],
          context,
          options,
          readValue,
        )

        const importantDeclarations = enhanceDeclarations(
          block.importantDeclarations ?? [],
          context,
          options,
          readValue,
        )

        if (
          declarations.length === 0 &&
          importantDeclarations.length === 0
        ) {
          return
        }

        return [
          rule,
          {
            type: 'supports',
            value: {
              condition: structuredClone(SUPPORTS_CONDITION),
              loc: rule.value.loc,

              rules: [
                {
                  type: 'style',
                  value: {
                    ...rule.value,
                    rules: [],

                    declarations: {
                      declarations,
                      importantDeclarations,
                    },
                  },
                },
              ],
            },
          },
        ]
      },
    },
  }
}
