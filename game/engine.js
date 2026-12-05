import { FIRST_REALM, birth, equipment, exploreText, fightText, grade, hash, isMortal, itemPower, layers, realms, relic, sect, slots, surroundings, technique, title } from './world.js'

export const lanes = {
  battle: { name: '斗法', ms: 14000, order: 1, stage: FIRST_REALM },
  explore: { name: '探索', ms: 21000, order: 2, stage: FIRST_REALM },
  quest: { name: '宗门任务', ms: 37000, order: 3, stage: FIRST_REALM },
  alchemy: { name: '炼丹', ms: 29000, order: 4, stage: 6 },
  study: { name: '功法参悟', ms: 26000, order: 5, stage: FIRST_REALM },
  forge: { name: '炼器', ms: 51000, order: 6, stage: 8 }
}
export const statNames = {
  fights: '斗法', wins: '胜场', explored: '探索', quests: '宗门任务', pills: '丹药炼服',
  studies: '功法参悟', forged: '炼器与强化', drops: '鉴定器物', salvaged: '分解装备',
  rare: '重大机缘', breakthroughs: '突破', setbacks: '突破失利', ascensions: '飞升'
}
export const resourceNames = { stones: '灵石', herbs: '灵药', ore: '玄铁', merit: '宗门贡献', qi: '累计修为' }
const LOG_LIMIT = 48
export const unlockingStages = [...new Set(Object.values(lanes).map(lane => lane.stage))].sort((a, b) => a - b)
export const WORLD_YEAR = 30000
export const MAX_TIME = 8640000000000000
const statOrder = Object.keys(statNames)
const resourceOrder = Object.keys(resourceNames)
const empty = (keys, value) => Object.fromEntries(keys.map(key => [key, value]))
const max = (a, b) => a > b ? a : b
const mod = (a, b) => ((a % b) + b) % b

export function create(name, seed, now) {
  const cleanName = name.trim().slice(0, 16)
  if (!cleanName || !Number.isSafeInteger(now) || now < 0 || now > MAX_TIME) throw new Error('道号或时辰无效')
  return {
    name: cleanName, seed: seed >>> 0, createdAt: now, savedAt: now, time: 0,
    stage: 0, peak: 0, work: 0, attempts: 0, lifeStart: 0, lives: 0, legacy: '0', combatEdge: 0,
    stats: empty(statOrder, 0), resources: empty(resourceOrder, '0'),
    laneStarts: Object.fromEntries(unlockingStages.map(stage => [stage, null])),
    gear: slots.map(() => null), inheritances: [], milestones: [],
    journal: [{ time: 0, order: 0, kind: '法缘', text: `${cleanName}循着乡人的传说走进青岚山，想寻访仙踪。` }]
  }
}
export const traits = state => birth(state.seed, state.lives)
const realmRank = stage => Math.floor(stage / layers.length)
const finalNamedRealm = realms.length - 1
const layerWeights = [0, 0.18, 0.41, 0.72]
const realmCost = rank => {
  const steps = Math.min(rank, finalNamedRealm) - 1
  const beyond = Math.max(0, rank - finalNamedRealm)
  // The named realms rise geometrically. A polynomial tail keeps the calendar
  // usable beyond them, including at the edge of JavaScript's timestamp range.
  return Math.min(MAX_TIME / 32, 360000 * 1.55 ** steps * (1 + beyond / 4) ** 2.1)
}
const lifeSpan = state => {
  const previousSpan = (90 + state.lives * 3) * WORLD_YEAR + state.peak * 185000
  // A reborn cultivator can regain the two lost layers and attempt the next
  // breakthrough even if every attempt requires the guaranteed retry.
  const realmSpan = isMortal(state.peak) ? 0 : Math.ceil(10 * realmCost(realmRank(state.peak)))
  return Math.min(MAX_TIME, Math.max(previousSpan, realmSpan))
}
export const lifeRemaining = state => state.lifeStart + lifeSpan(state) - state.time
function cultivationSpeed(state) {
  const gift = traits(state)
  return 1 + (gift.insight - 54) / 180 + (gift.rare ? 0.13 : 0) + Math.min(0.35, state.lives / 50)
}
export function previousThreshold(state) {
  return Math.round((25 + state.stage * 1.85 + realmRank(state.stage) * 4) * 1000 / cultivationSpeed(state))
}
export function threshold(state) {
  if (isMortal(state.stage)) return Math.round(150000 / cultivationSpeed(state))
  const rank = realmRank(state.stage)
  const base = realmCost(rank)
  const difference = realmCost(rank + 1) - base
  const cost = base + difference * layerWeights[state.stage % layers.length]
  return Math.round(cost / cultivationSpeed(state))
}
const qiRate = stage => (BigInt(stage) + 1n) ** 3n
const add = (state, key, value) => { state.resources[key] = (BigInt(state.resources[key]) + value).toString() }
const countMultiples = (from, to, period, offset) => Math.floor((to - offset) / period) - Math.floor((from - offset) / period)
const lastMatch = (to, period, offset) => to - mod(to - offset, period)
const event = (events, time, order, kind, text) => events.push({ time, order, kind, text })
function milestone(state, events, time, order, kind, text) {
  const entry = { time, order, kind, text }
  events.push(entry)
  state.milestones.push(entry)
}

function equip(state, item, slot) {
  const old = state.gear[slot]
  if (!old || BigInt(item.score) >= BigInt(old.score)) state.gear[slot] = item
}

function updateLaneStarts(state) {
  for (const stage of unlockingStages) {
    state.laneStarts[stage] = state.stage >= stage ? state.laneStarts[stage] ?? state.time : null
  }
}

const phaseFor = (state, lane) => state.laneStarts[lane.stage] % lane.ms
function completedLaneCycles(state, lane, end) {
  if (state.laneStarts[lane.stage] === null) return 0
  const phase = phaseFor(state, lane)
  return Math.floor((end - phase) / lane.ms) - Math.floor((state.time - phase) / lane.ms)
}

function cycles(state, end, events, journalFloor) {
  if (isMortal(state.stage)) return
  const scale = qiRate(state.stage)
  const gift = traits(state)
  const stageSeed = hash(state.seed, state.stage, state.lives)
  const rarePeriod = 1297 + (99 - gift.luck) * 11
  const rareOffset = stageSeed % rarePeriod
  const failureOffset = stageSeed % 7
  // A new realm attunes the current equipment. Repeated encounters within it
  // use the same defense profile so their outcomes can be counted in bulk.
  const difficulty = state.stage % 4 === 3 ? 2 : 0
  const failurePeriod = 5 + Math.floor((gift.insight + gift.luck) / 48) + state.combatEdge - difficulty
  const { stats } = state
  const beforeSalvage = stats.salvaged
  add(state, 'qi', BigInt(end - state.time) * scale)

  for (const [key, lane] of Object.entries(lanes)) {
    const count = completedLaneCycles(state, lane, end)
    if (!count) continue
    const phase = phaseFor(state, lane)
    const to = Math.floor((end - phase) / lane.ms)
    const from = to - count
    const firstQuest = key === 'quest' && !stats.quests ? from + 1 : -1
    const n = BigInt(count)
    switch (key) {
      case 'battle': {
        const wins = count - countMultiples(from, to, failurePeriod, failureOffset)
        stats.fights += count
        stats.wins += wins
        add(state, 'stones', scale * BigInt(wins * 6))
        add(state, 'ore', BigInt(wins))
        break
      }
      case 'explore': {
        stats.explored += count
        stats.drops += count
        const caches = countMultiples(from, to, 19, stageSeed % 19)
        add(state, 'stones', (n + BigInt(caches) * 13n) * scale)
        add(state, 'herbs', n * (3n + BigInt(state.stage)))
        for (let slot = 0; slot < slots.length; slot++) {
          const index = lastMatch(to, slots.length, slot)
          if (index > from) equip(state, equipment(state.seed, state.stage, slot, index, false, false, phase), slot)
        }
        const rareCount = countMultiples(from, to, rarePeriod, rareOffset)
        stats.rare += rareCount
        stats.drops += rareCount
        if (rareCount) {
          const last = lastMatch(to, rarePeriod, rareOffset)
          add(state, 'stones', BigInt(rareCount) * 99n * scale)
          // Five consecutive rare finds cover all slots when the stride is coprime to five.
          for (let index = last; index > from && index > last - slots.length * rarePeriod; index -= rarePeriod) {
            const slot = mod(index, slots.length)
            equip(state, equipment(state.seed, state.stage, slot, index, true, false, phase), slot)
          }
          const first = Math.max(from + 1, last - 15 * rarePeriod)
          for (let index = last; index >= first; index -= rarePeriod) {
            milestone(state, events, index * lane.ms + phase, 12, '天授', `石门自启，一束玄光照出「${relic(state.seed, index)}」与一件天授灵宝。`)
          }
          const acquired = []
          for (let index = last; index >= first; index -= rarePeriod) acquired.unshift(relic(state.seed, index))
          state.inheritances = [...state.inheritances, ...acquired].slice(-8)
        }
        break
      }
      case 'quest':
        stats.quests += count
        add(state, 'merit', n * (2n + BigInt(state.stage)))
        add(state, 'stones', n * scale * 4n)
        break
      case 'alchemy':
        stats.pills += count
        // Each cycle gathers its own ingredients, consumes one and stores the surplus.
        add(state, 'herbs', n)
        break
      case 'study': stats.studies += count; break
      case 'forge':
        stats.forged += count
        stats.drops += count
        add(state, 'ore', n * 2n)
        for (let slot = 0; slot < slots.length; slot++) {
          const index = lastMatch(to, slots.length, slot)
          if (index > from) equip(state, equipment(state.seed, state.stage, slot, index, false, true, phase), slot)
        }
        break
    }
    const begin = Math.max(from + 1, to - LOG_LIMIT + 1, Math.ceil((journalFloor - phase) / lane.ms))
    for (let index = begin; index <= to; index++) {
      const timestamp = index * lane.ms + phase
      const n = hash(stageSeed, index, key)
      const field = surroundings(state.seed, state.stage, index)
      let message
      let kind = lane.name
      switch (key) {
        case 'battle': message = fightText(field, mod(index - failureOffset, failurePeriod) !== 0, n); break
        case 'explore': {
          const item = equipment(state.seed, state.stage, mod(index, slots.length), index)
          message = `${exploreText(field, n)}辨得${grade(item.rank)}「${item.name}」。`
          if (mod(index - stageSeed % 19, 19) === 0) {
            kind = '奇遇'
            message = `两路修士在${field.site}争夺宝匣。你勘破匣底的幻阵，从暗格中带回一捧上品灵石。`
          }
          break
        }
        case 'quest':
          if (index === firstQuest) kind = '入宗'
          message = index === firstQuest ? `山门为你而开，自此拜入${sect(state.seed)}，领了第一道玉牌。` : `已了结「${field.task}」一事，传功长老将功绩记入玉册。`
          break
        case 'alchemy': message = ['炉火渐敛，一枚凝气丹落入掌中，服下后灵息绵长。', '以灵泉调和药性，服下一炉养元丹，渐入定境。', '丹香散过洞口，你服下洗髓丹，缓缓炼去浊气。'][n % 3]; break
        case 'study': {
          const study = stats.studies - (to - index)
          const name = technique(state.seed, study)
          if (study % 8 === 0) kind = '顿悟'
          message = study % 8 === 0 ? `心中一动，旧法与新篇相印，转修「${name}」。` : `静坐参详「${name}」，又推演明白了一处灵气流转。`
          break
        }
        case 'forge': {
          const item = equipment(state.seed, state.stage, mod(index, slots.length), index, false, true)
          const crafts = ['地火渐熄，炉中现出', '护主灵纹刻成，你为新器命名', '以灵液冷却坯胎，取出']
          message = `${crafts[n % crafts.length]}「${item.name}」，顺手温养随身法器。`
          break
        }
      }
      event(events, timestamp, lane.order, kind, message)
    }
  }
  stats.salvaged = stats.drops - state.gear.filter(Boolean).length
  if (stats.salvaged > beforeSalvage) add(state, 'ore', BigInt(stats.salvaged - beforeSalvage))
}

function practiceGain(state, end) {
  const doses = completedLaneCycles(state, lanes.alchemy, end)
  const studies = completedLaneCycles(state, lanes.study, end)
  return end - state.time + doses * 1700 + studies * 900
}

function practiceEnd(state, end) {
  const needed = threshold(state) - state.work
  if (practiceGain(state, end) < needed) return end
  let lo = state.time
  let hi = end
  while (lo < hi) {
    const middle = lo + Math.floor((hi - lo) / 2)
    if (practiceGain(state, middle) < needed) lo = middle + 1
    else hi = middle
  }
  return lo
}

function attune(state) {
  state.combatEdge = state.gear.reduce((edge, item) => {
    if (!item || item.stage + 5 < state.stage) return edge
    return edge + (item.rare ? 2 : 1)
  }, 0)
}

function transition(state, events) {
  if (state.work >= threshold(state)) {
    const roll = hash(state.seed, state.stage, state.lives, state.attempts) % 100
    const mortal = isMortal(state.stage)
    const tribulation = !mortal && state.stage % 4 === 3
    const odds = (tribulation ? 64 : 86) + Math.floor(traits(state).luck / 12)
    if (roll >= odds && state.attempts < 2) {
      state.attempts++
      state.stats.setbacks++
      state.work = Math.floor(state.work * 0.62)
      event(events, state.time, 20, '失利', mortal
        ? '山风骤起，初觉的那一缕灵息转眼散尽。你照着石壁上的图示重试。'
        : '灵台震荡，散去部分积修。你稳住呼吸，重新入定。')
    } else {
      state.work = 0
      state.attempts = 0
      state.stage = mortal ? FIRST_REALM : state.stage + 1
      updateLaneStarts(state)
      state.peak = Math.max(state.peak, state.stage)
      attune(state)
      state.stats.breakthroughs++
      const ascended = tribulation && state.stage >= 40
      if (ascended) state.stats.ascensions++
      const kind = mortal ? '入道' : ascended ? '飞升' : '突破'
      const message = mortal
        ? '你静坐于石壁前，终于将一缕天地灵气引入经脉，就此踏入炼气初期。'
        : tribulation ? `劫云散尽，霞光自云隙洒下。你踏入${title(state.stage)}。` : `灵息周行无碍，识海渐清。你已修至${title(state.stage)}。`
      milestone(state, events, state.time, 20, kind, message)
    }
  }
  if (state.time - state.lifeStart >= lifeSpan(state)) {
    state.lives++
    state.legacy = (BigInt(state.legacy) + BigInt(state.peak + 1) ** 2n).toString()
    state.stage = Math.max(0, state.peak - 2)
    updateLaneStarts(state)
    state.work = 0
    state.attempts = 0
    state.lifeStart = state.time
    attune(state)
    milestone(state, events, state.time, 21, '轮回', `这一世的呼吸终于归于寂静。第${state.lives + 1}世醒来时，你仍记得前尘的一线道意，重凝至${title(state.stage)}。`)
  }
}

export function advance(state, now) {
  if (!Number.isSafeInteger(now) || now < 0 || now > MAX_TIME) throw new Error('结算时辰无效')
  if (now <= state.savedAt) return state
  const target = now - state.createdAt
  const journalFloor = Math.max(0, target - LOG_LIMIT * lanes.battle.ms)
  let events = state.journal
  while (state.time < target) {
    const untilLife = state.lifeStart + lifeSpan(state)
    const end = practiceEnd(state, Math.min(target, untilLife))
    cycles(state, end, events, journalFloor)
    state.work += practiceGain(state, end)
    state.time = end
    transition(state, events)
    if (events.length > LOG_LIMIT * 8) events = recent(events)
    if (state.milestones.length > 64) state.milestones = recent(state.milestones, 16)
  }
  state.journal = recent(events)
  state.milestones = recent(state.milestones, 16)
  state.savedAt = now
  return state
}
function recent(events, limit = LOG_LIMIT) {
  return events.sort((a, b) => a.time - b.time || a.order - b.order).slice(-limit)
}

export function progress(state) {
  const goal = threshold(state)
  const active = { practice: [state.work, goal] }
  if (!isMortal(state.stage)) active.breakthrough = [Math.max(0, state.work - goal * 0.62), goal * 0.38]
  for (const [key, lane] of Object.entries(lanes)) {
    const start = state.laneStarts[lane.stage]
    if (start !== null) active[key] = [(state.time - start) % lane.ms, lane.ms]
  }
  return active
}
const nextField = (state, lane) => surroundings(state.seed, state.stage, Math.floor((state.time - phaseFor(state, lane)) / lane.ms) + 1)
export const currentWorld = state => isMortal(state.stage) ? { world: '青岚山脉', site: '青岚山旧道' } : nextField(state, lanes.explore)
export const currentEnemy = state => nextField(state, lanes.battle).enemy
export const currentTask = state => nextField(state, lanes.quest).task
export function character(state) {
  const gift = traits(state)
  // Fixed-point mantissa with a separate decimal exponent. Never expand the exponent.
  const base = 12500n + BigInt(state.stage % 8) * 9000n
  const enhancement = BigInt(state.stats.forged) + BigInt(state.legacy)
  const equipmentPower = state.gear.reduce((sum, item) => sum + (item ? itemPower(item).coefficient : 0n), 0n)
  const constitutionBonus = gift.body === '凡骨' ? 0n : 1800n + BigInt(hash(gift.body) % 2700)
  const scale = base + 35n * equipmentPower + 7n * enhancement + constitutionBonus
  const exponent = Math.floor(state.stage / 8)
  const metric = (ratio, bonus) => ({ coefficient: scale * BigInt(ratio) / 12500n + BigInt(bonus), exponent })
  const knowledge = technique(state.seed, state.stats.studies)
  const rank = ['外门弟子', '内门弟子', '亲传弟子', '执事', '长老', '太上长老']
  const standing = Math.floor(Math.sqrt(state.stats.quests / 4))
  return {
    ...gift, remaining: lifeRemaining(state),
    power: metric(52, gift.insight), attack: metric(21, 4), defense: metric(16, 3),
    spirit: metric(13, gift.insight), bodyPower: metric(18, 2), speed: metric(12, gift.luck),
    knowledge, knowledgeLevel: state.stats.studies % 8 + 1, knowledgeVolume: Math.floor(state.stats.studies / 8) + 1,
    sect: state.stats.quests ? sect(state.seed) : '山野散修',
    standing: state.stats.quests ? rank[standing] ?? `第${standing - rank.length + 1}席护道真君` : '尚未入门'
  }
}

export function report(before, after) {
  return {
    duration: after.savedAt - before.savedAt,
    start: title(before.stage), end: title(after.stage),
    peak: title(after.peak), lives: after.lives - before.lives,
    stats: Object.fromEntries(statOrder.map(key => [key, after.stats[key] - before.stats[key]])),
    resources: Object.fromEntries(resourceOrder.map(key => [key, (BigInt(after.resources[key]) - BigInt(before.resources[key])).toString()])),
    highlights: after.milestones.filter(item => item.time > before.time && ['入道', '天授', '突破', '飞升', '轮回'].includes(item.kind)).slice(-5)
  }
}
