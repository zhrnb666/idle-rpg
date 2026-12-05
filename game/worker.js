import { advance, report } from './engine.js'

self.onmessage = ({ data: { state, now } }) => {
  try {
    const before = structuredClone(state)
    advance(state, now)
    self.postMessage({ state, report: report(before, state) })
  } catch {
    self.postMessage({ error: '未能完成离线推演，原存档已保留。' })
  }
}
