import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '..')
/** The file as one line, without code comments: only what a person can read counts. */
const read = (file: string) =>
  fs
    .readFileSync(path.join(root, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/ .*$/gm, ' ')
    .replace(/\s+/g, ' ')
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return files(file)
    return /\.(tsx?|html)$/.test(entry.name) ? [file] : []
  })

describe('what the app says about the data it sends', () => {
  it('never claims that data does not leave the phone', () => {
    // Slips, cravings and check-ins are reported as logged (docs/APP_STORE_PRIVACY.md).
    const claim =
      /(never|nothing|not|n(?:'|&apos;)t) leaves? (your|this|the) (phone|iphone|device)|(your|all) data stays|100% private|fully anonymous/i
    const said = ['app', 'components', 'constants', 'utils', 'docs/legal-site']
      .flatMap(files)
      .concat('PRIVACY_POLICY.md')
      .filter((file) => claim.test(read(file)))
    expect(said).toEqual([])
  })

  it('names the health events where it asks, and where they are switched off', () => {
    for (const file of [
      'components/AnalyticsConsentPrompt.tsx',
      'components/privacy/PrivacyControls.tsx',
    ]) {
      expect(read(file)).toMatch(/a slip, craving or check-in was logged/)
    }
  })
})
