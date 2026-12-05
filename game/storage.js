import { MAX_TIME, lifeRemaining, previousThreshold, resourceNames, statNames, threshold, unlockingStages } from './engine.js'
import { hash, slots } from './world.js'

export const MASTER = 'fanren-idle.save.v1'
export const BACKUP = 'fanren-idle.backup.v1'
const version = 2
const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max
const string = (value, limit) => typeof value === 'string' && value.length > 0 && value.length <= limit
const decimal = value => typeof value === 'string' && /^(0|[1-9][0-9]{0,127})$/.test(value)

function valid(state, workThreshold) {
  if (!state || !string(state.name, 16) || !state.name.trim() || !integer(state.seed, 0, 0xffffffff)
    || !integer(state.createdAt, 0, MAX_TIME) || !integer(state.savedAt, state.createdAt, MAX_TIME)
    || state.time !== state.savedAt - state.createdAt || !integer(state.lifeStart, 0, state.time)
    || !integer(state.stage, 0, state.time) || !integer(state.peak, state.stage, state.time)
    || !integer(state.lives, 0, state.time) || !integer(state.attempts, 0, 2)
    || lifeRemaining(state) <= 0 || !decimal(state.legacy) || !integer(state.combatEdge, 0, 10) || !integer(state.work, 0, workThreshold(state) - 1)) return false
  if (state.laneStarts !== undefined && (!state.laneStarts || typeof state.laneStarts !== 'object'
    || unlockingStages.some(stage => state.stage >= stage
      ? !integer(state.laneStarts[stage], 0, state.time) : state.laneStarts[stage] !== null))) return false
  if (!state.stats || Object.keys(statNames).some(k => !integer(state.stats[k], 0, state.time))
    || state.stats.wins > state.stats.fights || state.stats.salvaged > state.stats.drops
    || !state.resources || Object.keys(resourceNames).some(k => !decimal(state.resources[k]))) return false
  if (!Array.isArray(state.gear) || state.gear.length !== slots.length || state.gear.some(item => item !== null &&
    (!item || !string(item.name, 80) || !string(item.affix, 60) || typeof item.rare !== 'boolean'
    || !integer(item.rank, 0, state.time) || !integer(item.stage, 0, state.peak) || !integer(item.cycle, 1, state.time) || !decimal(item.score)))) return false
  if (state.stats.salvaged !== state.stats.drops - state.gear.filter(Boolean).length) return false
  if (!Array.isArray(state.inheritances) || state.inheritances.length > 8 || !state.inheritances.every(item => string(item, 80))) return false
  const validEvents = (items, limit) => Array.isArray(items) && items.length <= limit && items.every(item =>
    item && integer(item.time, 0, state.time) && integer(item.order, 0, 21)
    && string(item.kind, 15) && string(item.text, 350))
  return validEvents(state.journal, 48) && state.journal.length > 0 && validEvents(state.milestones, 16)
}

export function encode(state) {
  const payload = JSON.stringify(state)
  return JSON.stringify({ version, checksum: hash(payload).toString(16), payload })
}

const cleanEvent = ({ time, order, kind, text }) => ({ time, order, kind, text })

export function decode(raw) {
  if (!string(raw, 512000)) throw new Error('没有可用的存档，或存档过大')
  let wrapper
  try { wrapper = JSON.parse(raw) } catch { throw new Error('存档格式无法读取') }
  if (![1, version].includes(wrapper?.version) || typeof wrapper.payload !== 'string') throw new Error('存档版本无法识别')
  if (hash(wrapper.payload).toString(16) !== wrapper.checksum) throw new Error('存档校验失败')
  let state
  try { state = JSON.parse(wrapper.payload) } catch { throw new Error('存档内容无法读取') }
  const legacy = wrapper.version === 1
  const workThreshold = legacy ? previousThreshold : threshold
  if (!valid(state, workThreshold)) throw new Error('存档中的修行记录不完整')
  // Use integer arithmetic to keep the old share of the bar even at large stages.
  const work = legacy
    ? Number(BigInt(state.work) * BigInt(threshold(state)) / BigInt(workThreshold(state)))
    : state.work
  // Whitelist persisted fields so imported files cannot introduce arbitrary state.
  return {
    name: state.name, seed: state.seed, createdAt: state.createdAt, savedAt: state.savedAt, time: state.time,
    stage: state.stage, peak: state.peak, work, attempts: state.attempts, lifeStart: state.lifeStart,
    lives: state.lives, legacy: state.legacy, combatEdge: state.combatEdge,
    // Existing characters keep their schedule for activities already unlocked.
    laneStarts: Object.fromEntries(unlockingStages.map(stage => [stage,
      state.laneStarts ? state.laneStarts[stage] : state.stage >= stage ? 0 : null])),
    stats: Object.fromEntries(Object.keys(statNames).map(k => [k, state.stats[k]])),
    resources: Object.fromEntries(Object.keys(resourceNames).map(k => [k, state.resources[k]])),
    gear: state.gear.map(item => item && ({ name: item.name, affix: item.affix, rare: item.rare, rank: item.rank, stage: item.stage, cycle: item.cycle, score: item.score })),
    inheritances: state.inheritances,
    journal: state.journal.map(cleanEvent), milestones: state.milestones.map(cleanEvent)
  }
}

export function load(storage) {
  let damaged = false
  for (const key of [MASTER, BACKUP]) {
    const raw = storage.getItem(key)
    if (!raw) continue
    try { return { state: decode(raw), raw, recovered: key === BACKUP, damaged } } catch { damaged = true }
  }
  return { state: null, raw: null, recovered: false, damaged }
}

export function write(storage, state, expected) {
  const current = storage.getItem(MASTER)
  if (current !== expected) return { conflict: true, raw: current }
  const raw = encode(state)
  if (raw === current) return { conflict: false, raw }
  if (current) {
    let verified = false
    try { decode(current); verified = true } catch { /* Keep the previous verified backup. */ }
    if (verified) storage.setItem(BACKUP, current)
  }
  storage.setItem(MASTER, raw)
  return { conflict: false, raw }
}
