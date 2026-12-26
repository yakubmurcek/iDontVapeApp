import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'

import { ANALYTICS_EVENTS } from '../utils/analytics'

vi.mock('posthog-react-native', () => ({ default: class {} }))

const root = path.resolve(__dirname, '..')
const doc = fs.readFileSync(path.join(root, 'docs/APP_STORE_PRIVACY.md'), 'utf8')

function sources(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return sources(file)
    return /\.tsx?$/.test(entry.name) ? [file] : []
  })
}

const files = ['app', 'components', 'hooks', 'store', 'utils'].flatMap(sources)

/** What the wall hands to a purchase (components/paywall/Paywall.tsx `context`). */
const SPREADS: Record<string, string[]> = { 'get().wallContext': ['placement', 'trigger'] }
/** Added to every `report()` call by store/subscriptionStore.ts. */
const REPORT_ADDS = ['placement', 'trigger', 'paywall_name']

/** The property names in `node`, following a local const and object spreads. Throws on anything else. */
function keysOf(node: ts.Expression | undefined, file: ts.SourceFile): string[] {
  if (!node) return []
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    return keysOf(node.expression, file)
  if (ts.isConditionalExpression(node)) {
    return [...keysOf(node.whenTrue, file), ...keysOf(node.whenFalse, file)]
  }
  if (ts.isIdentifier(node)) {
    let found: ts.Expression | undefined
    const find = (n: ts.Node): void => {
      if (ts.isVariableDeclaration(n) && n.name.getText(file) === node.text) found = n.initializer
      ts.forEachChild(n, find)
    }
    find(file)
    if (found && ts.isObjectLiteralExpression(found)) return keysOf(found, file)
  }
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap((p) => {
      if (!ts.isSpreadAssignment(p)) return [p.name!.getText(file).replace(/['"]/g, '')]
      return SPREADS[p.expression.getText(file)] ?? keysOf(p.expression, file)
    })
  }
  throw new Error(`${file.fileName}: cannot tell what "${node.getText(file)}" sends`)
}

/** Event -> every property any call sends with it; plus what `register()` puts on all events. */
function sentByTheCode() {
  const events = new Map<string, Set<string>>()
  const onAll = new Set<string>()
  for (const name of files) {
    const file = ts.createSourceFile(
      name,
      fs.readFileSync(path.join(root, name), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    )
    const visit = (n: ts.Node): void => {
      if (ts.isCallExpression(n)) {
        const callee = n.expression.getText(file)
        const event = n.arguments[0]?.getText(file).match(/^ANALYTICS_EVENTS\.(\w+)$/)?.[1]
        if (event) {
          const key = ANALYTICS_EVENTS[event as keyof typeof ANALYTICS_EVENTS]
          const props = events.get(key) ?? new Set<string>()
          keysOf(n.arguments[1], file).forEach((k) => props.add(k))
          if (callee === 'report') REPORT_ADDS.forEach((k) => props.add(k))
          events.set(key, props)
        } else if (callee === 'register') {
          keysOf(n.arguments[0], file).forEach((k) => onAll.add(k))
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(file)
  }
  return { events, onAll }
}

const ticks = (text: string) =>
  [...text.replace(/\([^)]*\)/g, '').matchAll(/`([^`]+)`/g)].map((m) => m[1])

describe('docs/APP_STORE_PRIVACY.md', () => {
  // The App Store answers are entered from this page, so it must not fall behind the code.
  const { events, onAll } = sentByTheCode()

  it('lists exactly the events the app sends, each with exactly its properties', () => {
    const sent = Object.fromEntries([...events].map(([event, props]) => [event, [...props].sort()]))
    const listed = Object.fromEntries(
      doc
        .split('\n')
        .map((line) => line.match(/^\| \*{0,2}`([a-z_]+)`\*{0,2}\s*\| (.*?) \| /))
        .filter((row) => row !== null)
        .map(([, event, props]) => [event, ticks(props).sort()]),
    )
    expect(Object.keys(sent).length).toBeGreaterThan(20)
    expect(listed).toEqual(sent)
  })

  it('misses no event that is sent some other way', () => {
    const code = files.map((name) => fs.readFileSync(path.join(root, name), 'utf8')).join('\n')
    const used = Object.entries(ANALYTICS_EVENTS)
      .filter(([name]) => new RegExp(`ANALYTICS_EVENTS\\.${name}\\b`).test(code))
      .map(([, event]) => event)
    expect(used.sort()).toEqual([...events.keys()].sort())
  })

  it('lists what goes with every event', () => {
    const section = doc.slice(doc.indexOf('**On every event**'), doc.indexOf('**Requests besides'))
    expect(onAll.size).toBeGreaterThan(5)
    for (const key of [...onAll, '$geoip_disable', 'app_environment']) {
      expect(section).toContain(`\`${key}\``)
    }
  })
})
