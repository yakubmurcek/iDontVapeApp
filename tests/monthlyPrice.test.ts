import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { PRODUCT_IDS, perMonthPrice, toPlans, yearlySavingPercent } from '../utils/purchases'

const perMonth = (displayPrice: string, price: number | null, currency: string) =>
  perMonthPrice(toPlans([{ id: PRODUCT_IDS.yearly, displayPrice, price, currency }])[0], 'en-US')

describe('the yearly price per month on the wall', () => {
  it("is worked out from the store's price and written the same way, in every storefront", () => {
    for (const [shown, price, currency, monthly] of [
      ['$49.99', 49.99, 'USD', '$4.16'],
      ['A$79.99', 79.99, 'AUD', 'A$6.66'],
      ['£49.99', 49.99, 'GBP', '£4.16'],
      ['59,99\u00a0€', 59.99, 'EUR', '4,99\u00a0€'],
      ['1\u00a0290,00\u00a0Kč', 1290, 'CZK', '107,50\u00a0Kč'],
      ['229,99\u00a0zł', 229.99, 'PLN', '19,16\u00a0zł'],
      ['CHF\u00a01’290.00', 1290, 'CHF', 'CHF\u00a0107.50'],
      ['¥8,000', 8000, 'JPY', '¥667'],
      ['₹4,999.00', 4999, 'INR', '₹416.58'],
      ['R$\u00a0249,90', 249.9, 'BRL', 'R$\u00a020,82'],
    ] as const) {
      expect(perMonth(shown, price, currency)).toBe(monthly)
    }
  })

  it('does not lose a cent or a percent to rounding', () => {
    expect(perMonth('$83.88', 83.88, 'USD')).toBe('$6.99')
    expect(perMonth('$71.88', 71.88, 'USD')).toBe('$5.99')
    const plan = (id: string, price: number) => ({ id, displayPrice: '', price, currency: 'USD' })
    const plans = toPlans([plan(PRODUCT_IDS.yearly, 21.6), plan(PRODUCT_IDS.monthly, 5)])
    expect(yearlySavingPercent(plans)).toBe(64)
  })

  it("still shows a price when the store's digits can't be read", () => {
    expect(perMonth('٤٩٫٩٩ ر.س.', 48, 'SAR')).toMatch(/4\.00/)
  })

  it('is left out when the store gives no number', () => {
    expect(perMonth('$49.99', null, 'USD')).toBeNull()
  })
})

it('no price is written into the app: they all come from the store', () => {
  const root = path.resolve(__dirname, '..')
  const files = (dir: string): string[] =>
    fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) return files(file)
      // dev-*.tsx redirect home in a release build.
      return /\.tsx?$/.test(entry.name) && !entry.name.startsWith('dev-') ? [file] : []
    })
  const price = /[$€£¥]\s?\d+[.,]?\d*|\b\d+(?:[.,\s]\d+)*\s?(?:Kč|€|zł|CZK|USD|EUR)/
  const found = ['app', 'components', 'constants', 'hooks', 'store', 'utils']
    .flatMap(files)
    .filter((file) =>
      price.test(
        fs
          .readFileSync(path.join(root, file), 'utf8')
          .replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/ .*$/gm, ' ')
          .replace(/\$\{/g, '{'),
      ),
    )
  expect(found).toEqual([])
})
