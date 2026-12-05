import { WORLD_YEAR, advance, character, create, currentEnemy, currentTask, currentWorld, lanes, progress, report, resourceNames, statNames } from './engine.js'
import { BACKUP, MASTER, decode, encode, load, write } from './storage.js'
import { grade, isMortal, slots, title } from './world.js'

const byId = id => document.getElementById(id)
const text = (id, value) => { byId(id).textContent = value }
function node(tag, value, className) {
  const item = document.createElement(tag)
  if (value !== undefined) item.textContent = value
  if (className) item.className = className
  return item
}
const show = (id, visible) => { byId(id).hidden = !visible }
const worldAge = new Intl.NumberFormat('zh-Hans')
const realTime = new Intl.DateTimeFormat('zh-Hans', { dateStyle: 'medium', timeStyle: 'short' })
const major = new Set(['入道', '入宗', '奇遇', '顿悟', '突破', '飞升', '轮回', '天授'])
const supreme = new Set(['飞升', '轮回', '天授'])
const preview = create('无名访客', 17, 0)
const pages = ['practice', 'character', 'journey', 'archive']
let page = 'practice'
let state = null
let expected = null
let pendingImport = null
let lastReport = null
let working = null
let interval = null
let lastWrite = 0
let drawnJournal = ''
let storageAvailable = true

function announce(message) {
  text('notice', message)
  show('notice', Boolean(message))
}
function niceNumber(value) {
  const coefficient = typeof value === 'object' ? value.coefficient : BigInt(value)
  const base = typeof value === 'object' ? value.exponent : 0
  const digits = coefficient.toString()
  const magnitude = digits.length - 1 + base
  if (magnitude < 5) return worldAge.format(Number(coefficient) * 10 ** base)
  const withPrecision = digits.padEnd(4, '0')
  return `${withPrecision[0]}.${withPrecision.slice(1, 4)} × 10^${magnitude}`
}
function duration(ms) {
  let seconds = Math.max(0, Math.floor(ms / 1000))
  const units = [[31536000, '年'], [86400, '天'], [3600, '时'], [60, '分'], [1, '秒']]
  const parts = []
  for (const [length, label] of units) {
    const part = Math.floor(seconds / length)
    if (part || (length === 1 && !parts.length)) parts.push(part + label)
    seconds %= length
  }
  return parts.slice(0, 3).join('')
}
function lifespan(ms) {
  const months = Math.max(0, Math.floor(ms / (WORLD_YEAR / 12)))
  const years = Math.floor(months / 12)
  const remainder = months % 12
  if (!months) return '不足一月'
  return [years ? `${worldAge.format(years)} 年` : '', remainder ? `${remainder} 个月` : ''].filter(Boolean).join(' ')
}
function details(id, pairs) {
  const target = byId(id)
  const children = pairs.map(([key, value]) => {
    const row = node('div')
    row.append(node('dt', key), node('dd', value))
    return row
  })
  target.replaceChildren(...children)
}
function timeline(id, journal, length) {
  const result = journal.slice(-length).reverse().map(item => {
    const li = node('li', undefined, supreme.has(item.kind) ? 'special supreme' : major.has(item.kind) ? 'special' : '')
    const top = node('div')
    top.append(node('b', item.kind), node('time', `第${worldAge.format(Math.floor(item.time / WORLD_YEAR) + 1)}年`))
    li.append(top, node('p', item.text))
    return li
  })
  byId(id).replaceChildren(...result)
}

const activityMeta = [
  ['practice', '气', '修为积累'],
  ['breakthrough', '劫', '突破瓶颈'],
  ['battle', '剑', lanes.battle.name],
  ['explore', '山', lanes.explore.name],
  ['quest', '令', lanes.quest.name],
  ['alchemy', '丹', lanes.alchemy.name],
  ['study', '卷', lanes.study.name],
  ['forge', '炉', lanes.forge.name]
]
const activityRows = Object.fromEntries(activityMeta.map(([key, icon, name]) => {
  const row = node('div', undefined, 'activity')
  const content = node('div')
  const header = node('div', undefined, 'act-title')
  const label = node('span', name)
  const caption = node('small')
  label.append(caption)
  const number = node('span', '0%', 'act-percent')
  header.append(label, number)
  const track = node('div', undefined, 'track')
  const bar = node('span', undefined, 'fill')
  track.setAttribute('role', 'progressbar')
  track.setAttribute('aria-label', name)
  track.setAttribute('aria-valuemin', '0')
  track.setAttribute('aria-valuemax', '100')
  track.append(bar)
  content.append(header, track)
  row.append(node('span', icon, 'act-icon'), content)
  byId('activities').append(row)
  return [key, { row, label, caption, number, bar, track }]
}))

function drawPractice(person, actor, world) {
  const mortal = isMortal(person.stage)
  text('summary-realm-label', mortal ? '身份' : '当前境界')
  text('summary-realm', title(person.stage))
  text('summary-life', lifespan(actor.remaining))
  text('flow-title', mortal ? '寻觅仙缘' : '自行修炼')
  const practiceLabel = mortal ? '寻访仙踪' : '修为积累'
  activityRows.practice.label.firstChild.nodeValue = practiceLabel
  activityRows.practice.track.setAttribute('aria-label', practiceLabel)
  text('summary-lives', `${person.lives} 世`)
  const descriptors = {
    practice: mortal ? (person.attempts ? '再试引气' : '访山问道') : '引气归元', breakthrough: person.attempts ? '调息再冲关' : '静候气满',
    battle: currentEnemy(person), explore: world.site,
    quest: person.stats.quests ? currentTask(person) : '叩问山门',
    alchemy: '调候炉火', study: actor.knowledge, forge: '温养本命法器'
  }
  const active = progress(person)
  for (const [key, row] of Object.entries(activityRows)) {
    const metric = active[key]
    row.row.hidden = !metric
    if (!metric) continue
    const [current, total] = metric
    const percent = Math.min(100, Math.floor(current / total * 100))
    row.caption.textContent = descriptors[key]
    row.number.textContent = percent + '%'
    row.bar.style.width = percent + '%'
    row.track.setAttribute('aria-valuenow', percent)
  }
  details('identity', [['灵根', actor.root], ['体质', actor.body], ['悟性', actor.insight], ['气运', actor.luck], ['出身', actor.origin], ['宗门', mortal ? '未入宗门' : actor.sect]])
}

function drawCharacter(person, actor) {
  const mortal = isMortal(person.stage)
  const cultivation = mortal ? [] : [
    ['累计修为', niceNumber(person.resources.qi)], ['神识', niceNumber(actor.spirit)],
    ['肉身', niceNumber(actor.bodyPower)], ['攻击', niceNumber(actor.attack)], ['防御', niceNumber(actor.defense)],
    ['速度', niceNumber(actor.speed)], ['轮回道蕴', niceNumber(person.legacy)]
  ]
  details('attributes', [['道号', person.name], [mortal ? '身份' : '境界', title(person.stage)],
    ['剩余寿元', lifespan(actor.remaining)], ['气运', actor.luck], ['悟性', actor.insight], ...cultivation])
  const current = node('p')
  if (mortal) {
    current.textContent = '尚未引气入体。'
    byId('techniques').replaceChildren(current)
  } else {
    current.append(node('strong', actor.knowledge), document.createTextNode(` · 第${actor.knowledgeVolume}卷 · 第${actor.knowledgeLevel}层`))
    byId('techniques').replaceChildren(current, node('p', person.inheritances.length ? person.inheritances.slice().reverse().join('、') : '尚未寻得古修传承。'))
  }
  const gear = person.gear.map((storedItem, slot) => {
    const item = mortal ? null : storedItem
    const card = node('article', undefined, item?.rare ? 'rare' : '')
    const description = node('div')
    description.append(node('span', slots[slot]), node('h3', item?.name ?? '虚位以待'))
    if (item) {
      const upgrades = Math.floor(person.stats.forged / slots.length)
      description.append(node('small', `${item.affix}${upgrades ? ` · 温养 ${upgrades} 次` : ''}`))
    }
    card.append(description, node('span', item ? grade(item.rank) : '空置', 'badge'))
    return card
  })
  byId('equipment').replaceChildren(...gear)
  details('bag', Object.entries(resourceNames).filter(([key]) => key !== 'qi').map(([key, name]) => [name, niceNumber(person.resources[key])]))
}

function drawJourney(person, actor, world) {
  const mortal = isMortal(person.stage)
  const encounters = mortal ? [] : [['斗法对手', currentEnemy(person)], ['宗门', actor.sect],
    ['宗门地位', actor.standing], ['当前委托', currentTask(person)], ['宗门贡献', niceNumber(person.resources.merit)]]
  details('sect', [['所处世界', world.world], ['当前去处', world.site], ...encounters])
  details('statistics', [['历练时长', duration(person.time)], ['最高境界', isMortal(person.peak) ? '尚未入道' : title(person.peak)], ['轮回次数', person.lives],
    ...Object.entries(statNames).map(([key, name]) => [name, niceNumber(person.stats[key])])])
}

function render() {
  const person = state ?? preview
  const actor = character(person)
  const world = currentWorld(person)
  const mortal = isMortal(person.stage)
  text('status', working ? '推演离线岁月' : state ? (mortal ? '寻访仙缘中' : '自动修行中') : '未立道籍')
  text('flow-status', working ? '正在推演' : state ? '持续运转' : '待入道')
  text('hero-world', world.world)
  text('hero-life', `第${person.lives + 1}世`)
  text('hero-copy', state ? `${actor.origin} · ${actor.root}${mortal ? '' : ` · ${actor.sect}`}` : '一息入道，万古修行。')
  text('player-name', person.name)
  text('hero-realm', title(person.stage))
  show('create-form', !state)
  show('hero-player', Boolean(state))
  byId('export-save').disabled = !state
  text('save-state', !storageAvailable ? '本地保存不可用' : lastWrite ? '已自动存档 ' + realTime.format(lastWrite) : state ? '等待存档' : '未立道籍')
  if (page === 'practice') drawPractice(person, actor, world)
  if (page === 'character') drawCharacter(person, actor)
  if (page === 'journey') drawJourney(person, actor, world)
  const latest = person.journal.at(-1)
  const journalKey = `${page}:${person.seed}:${latest.time}:${latest.order}:${latest.text}`
  if (drawnJournal !== journalKey) {
    if (page === 'practice') timeline('short-log', person.journal, 5)
    if (page === 'journey') timeline('full-log', person.journal, 48)
    drawnJournal = journalKey
  }
}

function drawReport(result) {
  lastReport = result
  byId('show-report').disabled = false
  const summary = node('p')
  summary.append(node('strong', duration(result.duration)), document.createTextNode(` · ${result.start} → ${result.end} · 最高 ${result.peak}`))
  const rows = node('dl', undefined, 'details')
  const stats = [['轮回', result.lives], ...Object.entries(statNames).map(([key, label]) => [label, result.stats[key]]),
    ...Object.entries(resourceNames).map(([key, label]) => [label, result.resources[key]])]
  for (const [label, value] of stats) {
    const row = node('div')
    row.append(node('dt', label), node('dd', niceNumber(value)))
    rows.append(row)
  }
  const highlights = result.highlights.map(item => node('p', `${item.kind} · ${item.text}`))
  byId('report-content').replaceChildren(summary, rows, ...highlights)
  show('settlement', true)
}

function adopt() {
  expected = localStorage.getItem(MASTER)
  const saved = load(localStorage)
  state = saved.state
  lastWrite = state?.savedAt ?? 0
  if (saved.recovered) announce('主档受损，已读取上一份有效备份。')
  else if (saved.damaged) announce('现有道籍无法读取，可导入之前导出的备份。')
  return saved
}
function persist() {
  if (!state) return
  try {
    const result = write(localStorage, state, expected)
    if (result.conflict) {
      cancelWorker()
      const saved = adopt()
      if (!saved.damaged && !saved.recovered) announce('已同步另一页面的道籍。')
      resume()
      return
    }
    expected = result.raw
    lastWrite = state.savedAt
    storageAvailable = true
  } catch {
    storageAvailable = false
    announce('本地存档写入失败，请导出道籍文件。')
  }
}

function cancelWorker() {
  if (!working) return
  working.terminate()
  working = null
}
function settle(now) {
  const initial = state
  if (working) return
  let worker
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  } catch {
    settleLocal(initial, now)
    return
  }
  working = worker
  worker.onmessage = ({ data }) => {
    if (working !== worker) return
    cancelWorker()
    if (data.error) settleLocal(initial, now)
    else completeSettlement(data.state, data.report)
  }
  worker.onerror = () => {
    if (working !== worker) return
    cancelWorker()
    settleLocal(initial, now)
  }
  worker.postMessage({ state: initial, now })
  render()
}
function settleLocal(initial, now) {
  // Older browsers can yield between chunks without requiring a module worker.
  const copy = JSON.parse(JSON.stringify(initial))
  const token = { canceled: false, terminate() { this.canceled = true } }
  working = token
  function chunk() {
    if (working !== token || token.canceled) return
    try {
      advance(copy, Math.min(now, copy.savedAt + 7 * 86400000))
      if (copy.savedAt < now) setTimeout(chunk, 0)
      else {
        working = null
        completeSettlement(copy, report(initial, copy))
      }
    } catch {
      working = null
      announce('离线推演失败，原存档已保留。重新打开游戏可重试。')
      render()
    }
  }
  render()
  setTimeout(chunk, 0)
}
function completeSettlement(after, result) {
  state = after
  persist()
  if (state === after) drawReport(result)
  render()
}

const OFFLINE_AFTER = 45000
function tick(forceSave = false) {
  if (!state || working) return
  const now = Date.now()
  if (now - state.savedAt >= OFFLINE_AFTER) {
    settle(now)
    return
  }
  advance(state, now)
  if (forceSave || state.savedAt >= lastWrite + 12000) persist()
  if (!document.hidden) render()
}
function pause() {
  clearInterval(interval)
  interval = null
  if (state && !working) {
    // Don't start a worker while the browser is suspending the page.
    const now = Date.now()
    if (now - state.savedAt < OFFLINE_AFTER) advance(state, now)
    persist()
  }
}
function resume() {
  clearInterval(interval)
  interval = null
  if (state && !document.hidden) {
    tick()
    interval = setInterval(tick, 1000)
  }
  render()
}

function selectPage() {
  const requested = window.location.hash.slice(1)
  page = pages.includes(requested) ? requested : 'practice'
  for (const name of pages) {
    show('panel-' + name, name === page)
    const link = document.querySelector(`[data-page="${name}"]`)
    if (name === page) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  render()
}
window.addEventListener('hashchange', () => {
  selectPage()
  window.scrollTo(0, 0)
})
document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume())
window.addEventListener('pagehide', pause)
window.addEventListener('pageshow', resume)
window.addEventListener('storage', event => {
  if (event.key !== MASTER || event.newValue === expected) return
  cancelWorker()
  try { adopt(); resume() } catch { announce('无法同步其他页面的存档。') }
})

byId('create-form').addEventListener('submit', event => {
  event.preventDefault()
  if (state) return
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  const name = byId('name').value.trim() || ['云归', '问玄', '临渊', '照野', '听松', '青竹'][seed % 6]
  state = create(name, seed, Date.now())
  announce('')
  persist()
  resume()
})
byId('dismiss-report').addEventListener('click', () => show('settlement', false))
byId('show-report').addEventListener('click', () => {
  if (!lastReport) return
  drawReport(lastReport)
  byId('settlement').scrollIntoView({ block: 'nearest' })
})
byId('export-save').addEventListener('click', () => {
  if (!state) return
  if (!working && Date.now() - state.savedAt < OFFLINE_AFTER) tick(true)
  const url = URL.createObjectURL(new Blob([encode(state)], { type: 'application/json' }))
  const link = node('a')
  link.href = url
  link.download = `凡人修仙传-${state.name}-${state.savedAt}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  announce('已生成道籍备份文件。')
})
function inspectImport(raw) {
  pendingImport = decode(raw)
  text('import-summary', `${pendingImport.name} · ${title(pendingImport.stage)} · ${realTime.format(pendingImport.savedAt)}。采用后将替换当前道籍。`)
  show('import-preview', true)
}
byId('import-save').addEventListener('click', () => byId('save-file').click())
byId('save-file').addEventListener('change', async event => {
  const file = event.target.files[0]
  try {
    if (file) {
      pendingImport = null
      show('import-preview', false)
      if (file.size > 512000) throw new Error('存档文件过大')
      inspectImport(await file.text())
    }
  } catch (error) { announce(error.message) }
  event.target.value = ''
})
byId('restore-backup').addEventListener('click', () => {
  try {
    const raw = localStorage.getItem(BACKUP)
    if (!raw) throw new Error('尚无上一份自动备份，可先导出当前道籍。')
    inspectImport(raw)
  } catch (error) { announce(error.message) }
})
byId('cancel-import').addEventListener('click', () => {
  pendingImport = null
  show('import-preview', false)
})
byId('apply-import').addEventListener('click', () => {
  if (!pendingImport) return
  cancelWorker()
  state = pendingImport
  pendingImport = null
  lastReport = null
  byId('show-report').disabled = true
  show('settlement', false)
  show('import-preview', false)
  announce('已采用导入的道籍。')
  persist()
  resume()
})

try { adopt() } catch {
  storageAvailable = false
  announce('浏览器限制了本地存档。可正常修行，请在退出前导出道籍。')
}
selectPage()
resume()
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)
    .then(() => text('pwa-state', '离线资源已备妥。'))
    .catch(() => text('pwa-state', '离线缓存未完成，请通过 HTTPS 联网刷新。'))
} else text('pwa-state', '当前页面无法启用离线缓存，请通过 HTTPS 打开。')
