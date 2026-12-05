import test from 'node:test'
import assert from 'node:assert/strict'
import { formatCount } from '../game/numbers.js'

test('大数按四位分组，显示万、亿及更高中文单位', () => {
  for (const [value, expected] of [
    [0, '0'], [9999, '9,999'], [10000n, '1 万'], ['12501', '1.25 万'],
    ['123456789', '1.23 亿'], ['1234567890123', '1.23 万亿'],
    [{ coefficient: 12345n, exponent: 12 }, '1.23 京'],
    [{ coefficient: 0n, exponent: 12 }, '0']
  ]) assert.equal(formatCount(value), expected)
})

test('巨大指数保持省略显示，避免生成超长数字', () => {
  const count = formatCount({ coefficient: 123456n, exponent: 8000000 })
  assert.equal(count, '1234…（8,000,006 位）')
})
