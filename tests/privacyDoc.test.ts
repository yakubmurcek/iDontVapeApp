import fs from 'node:fs'
import path from 'node:path'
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

describe('docs/APP_STORE_PRIVACY.md', () => {
  // The App Store answers are entered from this page, so it must not fall behind the code.
  it('lists exactly the analytics events the app sends', () => {
    const code = ['app', 'components', 'hooks', 'store', 'utils']
      .flatMap(sources)
      .map((file) => fs.readFileSync(path.join(root, file), 'utf8'))
      .join('\n')
    const sent = Object.entries(ANALYTICS_EVENTS)
      .filter(([name]) => new RegExp(`ANALYTICS_EVENTS\\.${name}\\b`).test(code))
      .map(([, event]) => event)
    const listed = [...doc.matchAll(/^\| \*{0,2}`([a-z_]+)`/gm)].map((match) => match[1])
    expect(sent.length).toBeGreaterThan(20)
    expect(listed.sort()).toEqual(sent.sort())
  })
})
