import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, character, create, progress, report, threshold } from '../game/engine.js'
import { birth, equipment, grade, hash, realm, realms, title } from '../game/world.js'

const start = 1796480000000
const hour = 3600000
const day = 24 * hour
const year = 365 * day
const actor = (seed = 381659) => create('临渊', seed, start)

test('任意时间分段的在线推进与整段离线结算完全相等', () => {
  for (const seed of [1, 17, 381659]) {
    const bulk = advance(actor(seed), start + hour * 9)
    const incremental = actor(seed)
    let offset = 0
    while (offset < hour * 9) {
      offset = Math.min(hour * 9, offset + 211 + hash(seed, offset) % 4231)
      advance(incremental, start + offset)
    }
    assert.deepEqual(incremental, bulk)
  }
})

test('离线一年使用同一规则并完整结算、性能远快于逐秒模拟', t => {
  const begin = performance.now()
  const before = actor()
  const bulk = advance(actor(), start + year)
  t.diagnostic(`一年离线结算 ${Math.round(performance.now() - begin)} 毫秒`)
  assert.ok(performance.now() - begin < 4000)
  const monthly = actor()
  for (let month = 1; month <= 12; month++) advance(monthly, start + Math.floor(year * month / 12))
  assert.deepEqual(bulk, monthly)
  const result = report(before, bulk)
  assert.equal(result.duration, year)
  assert.equal(result.stats.fights, Math.floor(year / 14000))
  assert.equal(result.stats.explored, Math.floor(year / 21000))
  assert.ok(result.stats.ascensions > 0)
  assert.ok(result.stats.rare > 0)
  assert.ok(result.lives > 0)
  assert.ok(result.highlights.length > 0)
  assert.ok(bulk.peak > realms.length * 4)
  assert.ok(bulk.gear.every(Boolean))
  assert.ok(bulk.inheritances.length > 0)
})

test('跨多个十年可继续成长，边界及精确资源不溢出', () => {
  const first = advance(actor(), start + 20 * year)
  const previous = structuredClone(first)
  const second = advance(first, start + 70 * year)
  assert.ok(second.peak > previous.peak)
  assert.ok(second.stats.breakthroughs > previous.stats.breakthroughs)
  assert.ok(second.lives > previous.lives)
  assert.ok(BigInt(second.resources.qi) > BigInt(Number.MAX_SAFE_INTEGER))
  assert.ok(BigInt(second.legacy) > BigInt(previous.legacy))
  assert.ok(character(second).power.exponent > character(previous).power.exponent)
  for (const [n, maximum] of Object.values(progress(second))) assert.ok(n >= 0 && n < maximum)
  assert.ok(second.journal.length <= 48)
  assert.ok(second.milestones.length <= 16)
  assert.ok(second.inheritances.length <= 8)
  assert.equal(second.gear.length, 5)
})

test('首次扣关、惩罚、保底突破、宗门和器物均自动执行', () => {
  const seed = Array.from({ length: 2000 }, (_, index) => index).find(candidate =>
    hash(candidate, 0, 0, 0) % 100 >= 86 + Math.floor(birth(candidate).luck / 12))
  assert.notEqual(seed, undefined)
  const person = actor(seed)
  advance(person, start + threshold(person))
  assert.equal(person.stage, 0)
  assert.equal(person.attempts, 1)
  assert.ok(person.work < threshold(person))
  assert.equal(person.stats.setbacks, 1)
  advance(person, start + 4 * hour)
  assert.ok(person.stage > 0)
  assert.ok(person.stats.quests > 0)
  assert.ok(person.stats.forged > 0)
  assert.ok(person.stats.pills > 0)
  assert.ok(person.stats.wins > 0 && person.stats.wins < person.stats.fights)
  assert.ok(person.gear.every(Boolean))
  assert.ok(person.stats.salvaged > 0)
  assert.notEqual(character(person).sect, '山野散修')
  assert.ok(BigInt(person.resources.stones) > 0n)
})

test('时间回拨和零时长不会重算，活动恰在边界结算一次', () => {
  const person = advance(actor(), start + 13999)
  assert.equal(person.stats.fights, 0)
  advance(person, start + 14000)
  assert.equal(person.stats.fights, 1)
  const snapshot = structuredClone(person)
  advance(person, start + 14000)
  advance(person, start + 9000)
  assert.deepEqual(person, snapshot)
})

test('无限扩展境界、品阶与世界可重现，隐藏体质和灵根可被抽取', () => {
  assert.equal(title(0), '凡人初期')
  assert.equal(title(83), '道祖圆满')
  assert.notEqual(realm(84), realm(148))
  assert.notEqual(grade(900000), grade(900016))
  assert.notEqual(grade(900000), undefined)
  const gifts = Array.from({ length: 600 }, (_, i) => birth(i))
  assert.ok(gifts.some(gift => gift.rare))
  assert.ok(new Set(gifts.map(gift => gift.body)).size >= 8)
  assert.deepEqual(equipment(44, 951, 3, 8, true), equipment(44, 951, 3, 8, true))
})
