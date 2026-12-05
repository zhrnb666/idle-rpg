import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, create, previousThreshold, threshold } from '../game/engine.js'
import { BACKUP, MASTER, decode, encode, load, write } from '../game/storage.js'
import { hash } from '../game/world.js'

const storage = () => {
  const data = new Map()
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}
const start = 1796480000000
const player = () => create('闻舟', 717, start)

test('道籍可以导出、导入并延续精确进度', () => {
  const sample = advance(player(), start + 31536000000)
  const loaded = decode(encode(sample))
  assert.deepEqual(loaded, sample)
  advance(loaded, start + 33536000000)
  assert.deepEqual(loaded, advance(sample, start + 33536000000))
})

test('备份滚动、主档损坏自动恢复且备份不被坏档覆盖', () => {
  const memory = storage()
  const sample = player()
  const first = write(memory, sample, null)
  advance(sample, start + 20000)
  write(memory, sample, first.raw)
  assert.equal(memory.getItem(BACKUP), first.raw)
  memory.setItem(MASTER, '截断的内容')
  const recovered = load(memory)
  assert.equal(recovered.recovered, true)
  assert.equal(recovered.state.time, 0)
  write(memory, recovered.state, '截断的内容')
  assert.equal(memory.getItem(BACKUP), first.raw)
  assert.equal(load(memory).recovered, false)
})

test('拒绝损坏、越界和未知版本的档案', () => {
  const original = encode(player())
  assert.throws(() => decode('{"version":2}'), /版本/)
  assert.throws(() => decode(original.replace('闻舟', '青竹')), /校验/)
  assert.throws(() => decode(encode({ ...player(), work: -1 })), /不完整/)
  assert.throws(() => decode(encode({ ...player(), savedAt: Infinity })), /不完整/)
  assert.throws(() => decode(encode({ ...player(), journal: [] })), /不完整/)
  assert.throws(() => decode(encode({ ...player(), savedAt: start + 3600000, time: 3600000 })), /不完整/)
  assert.throws(() => decode('a'.repeat(600000)), /过大/)
})

test('另一页面的存档和写入失败不会覆盖已有主档', () => {
  const memory = storage()
  const sample = player()
  const original = write(memory, sample, null)
  assert.equal(write(memory, sample, null).conflict, true)
  advance(sample, start + 5430)
  const limited = {
    ...memory,
    setItem: (key, value) => key === MASTER ? (() => { throw new Error('quota') })() : memory.setItem(key, value)
  }
  assert.throws(() => write(limited, sample, original.raw), /quota/)
  assert.equal(memory.getItem(MASTER), original.raw)
  assert.equal(memory.getItem(BACKUP), original.raw)
})

function oldSave(state) {
  const payload = JSON.stringify(state)
  return JSON.stringify({ version: 1, payload, checksum: hash(payload).toString(16) })
}

test('旧版道籍按原进度比例换算，并保留收获和活动排程', () => {
  const established = advance(player(), start + 4 * 3600000)
  const { laneStarts, ...legacy } = established
  const oldGoal = previousThreshold(legacy)
  legacy.work = Math.floor(oldGoal * 0.63)
  const expectedWork = Math.floor(legacy.work / oldGoal * threshold(legacy))
  const restored = decode(oldSave(legacy))
  assert.deepEqual(restored, { ...legacy, work: expectedWork, laneStarts: { 4: 0, 6: 0, 8: 0 } })
  assert.deepEqual(decode(oldSave({ ...legacy, laneStarts })).laneStarts, laneStarts)
  advance(restored, restored.savedAt + 120000)
  assert.ok(restored.stats.forged > legacy.stats.forged)
  assert.deepEqual(decode(encode(restored)), restored)

  const { laneStarts: oldSchedule, ...young } = player()
  const mortal = decode(oldSave(young))
  assert.deepEqual(mortal.laneStarts, { 4: null, 6: null, 8: null })
  advance(mortal, start + 14000)
  assert.equal(mortal.stats.fights, 0)
})
