export const realms = '凡人 炼气 筑基 金丹 元婴 化神 炼虚 合体 大乘 渡劫 人仙 地仙 天仙 真仙 玄仙 金仙 太乙金仙 大罗金仙 仙王 仙帝 道祖'.split(' ')
export const slots = ['飞剑', '法衣', '法宝', '戒指', '玉佩']
export const grades = '凡品 灵品 玄品 地品 天品 仙品 圣品 道品'.split(' ')
export const FIRST_REALM = 4
export const isMortal = stage => stage < FIRST_REALM
export const layers = ['初期', '中期', '后期', '圆满']
const origins = '山村药童 江湖游侠 没落世家 渔舟孤子 古寺俗徒 边城铁匠 荒山樵夫 流落书生 海商遗孤 剑冢守人'.split(' ')
const roots = '五行杂灵根 金木双灵根 水火双灵根 厚土灵根 青木灵根 离火灵根 玄水灵根 庚金灵根'.split(' ')
const rareRoots = '先天雷灵根 冰魄天灵根 空桑风灵根 虚空暗灵根 混沌五行根 时序灵根'.split(' ')
const bodies = '凡骨 无垢灵体 玄阴之体 赤阳之体 磐山道骨 青帝药身 星河剑骨 太虚灵胎 九劫雷体 不灭金身 轮回道体 鸿蒙道胎'.split(' ')
const techniques = '吐纳经 太清引气诀 流云御剑篇 玄河洗髓录 太阴观星法 藏锋剑谱 青帝长生经 烛龙照夜篇 万象归一诀'.split(' ')
const inheritances = '白猿剑仙遗篇 烛龙逆鳞 天河星图 荒古药王手札 无相道印 六道轮回碑 青莲剑种 混元一气 太虚天书 不灭古佛舍利 九天雷篆 归墟黑玉'.split(' ')
const prefixes = '照夜 沉星 归鹤 青冥 太初 浮光 玄霜 白虹 乘风 断潮 伏渊 流火 望舒 栖霞 烬月 无尘'.split(' ')
const terrain = '竹海 石窟 寒潭 古道 断崖 沙洲 雪岭 荒泽 剑冢 星墟 云宫 幽谷'.split(' ')
const domains = '青岚山脉 云梦泽 北冥冰原 东海仙岛 昆仑古墟 赤霄仙域 太虚天河 混元道庭'.split(' ')
const spirits = '赤瞳狐 玄背龟 月影狼 腐骨魔修 夺宝散修 碧鳞蟒 幽都鬼将 金羽鹏 血河道人 九首蛟'.split(' ')
const sects = '青云宗 玄霄剑阁 听雨楼 药王谷 太乙观 万法道院 星海仙宫'.split(' ')
const chores = '护送灵舟 修补山门阵眼 驱逐噬灵妖兽 搜寻失落玉简 清剿魔修据点 勘查灵矿 护送外门弟子'.split(' ')
const affixes = '破甲 御雷 回灵 护心 穿虚 凝神 淬骨 引星 斩邪 藏锋 长生'.split(' ')
const approaches = ['沿着石壁上的剑痕前行', '借一缕月光寻见了入口', '踩着晨雾越过山涧', '循着地底的水声摸索', '掩去气息绕过禁制', '辨清了残阵的生门', '在薄暮中追上一道遁光']
const finds = ['把灵草连根收入玉匣', '从塌落的丹室中拾得药种', '以晨露洗去灵株上的瘴气', '在无字碑背后发现一窝灵药', '折下一枝即将化雾的灵花']
const victories = ['剑势一转，胜负已分', '待对方气息衰竭，才踏出最后一步', '以符锁住退路，收回飞剑时天已将明', '破开护体灵光，收起对方遗落的灵石', '借地势分散杀招，最终守住了阵脚']
const retreats = ['以护身符挡下一击，循原路退回', '收住剑势，留待日后再战', '借碎裂的阵旗遁入雾中', '掩去伤口上的血气，退回洞府调息']

export function hash(...values) {
  let h = 2166136261
  for (const value of values) {
    const str = String(value)
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
    h = Math.imul(h ^ 255, 16777619)
  }
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return (h ^ (h >>> 16)) >>> 0
}
export const pick = (items, n) => items[n % items.length]
export function realm(stage) {
  const rank = Math.floor(stage / layers.length)
  if (rank < realms.length) return realms[rank]
  const depth = rank - realms.length
  return `${prefixes[depth % prefixes.length]}·第${Math.floor(depth / prefixes.length) + 1}重${pick(['界主', '天尊', '道君', '圣皇'], depth)}`
}
export const title = stage => isMortal(stage) ? '凡人' : `${realm(stage)}${pick(layers, stage)}`
export const grade = rank => grades[rank] ?? `${pick(prefixes, rank)}道器·${rank - grades.length + 1}阶`

export function birth(seed, lives = 0) {
  const n = hash(seed, lives, '出生')
  const rare = hash(n, '灵根') % 1000 < 25
  const physique = hash(n, '体质') % 1000
  return {
    root: rare ? pick(rareRoots, hash(n, 1)) : pick(roots, hash(n, 1)),
    body: bodies[physique < 740 ? 0 : physique < 980 ? 1 + hash(n, 2) % 6 : 7 + hash(n, 2) % 5],
    insight: 54 + hash(n, 3) % 46,
    luck: 22 + hash(n, 4) % 78,
    origin: pick(origins, hash(n, 5)),
    rare
  }
}
export function surroundings(seed, stage, cycle) {
  const n = hash(seed, stage, cycle)
  const world = domains[Math.floor(stage / 12)] ?? `第${Math.floor(stage / 12) - 7}纪·${pick(prefixes, Math.floor(stage / 12))}天域`
  const category = pick(['秘境', '洞府', '遗迹', '禁地', '仙域'], hash(n, 4) + stage)
  return {
    world, site: `${pick(prefixes, n)}${pick(terrain, hash(n, 1))}${category}`,
    enemy: `${stage >= 32 ? pick(prefixes, hash(n, 2)) + '·' : ''}${pick(spirits, hash(n, 3))}`,
    task: pick(chores, hash(n, 5))
  }
}
export const sect = seed => pick(sects, hash(seed, '宗门'))
export function technique(seed, count) {
  if (!count) return '吐纳经'
  const lineage = Math.floor(count / 8)
  const name = pick(techniques, hash(seed, lineage))
  return lineage >= techniques.length ? `${pick(prefixes, lineage)}·${name}（第${lineage + 1}卷）` : name
}
export const relic = (seed, index) => pick(inheritances, hash(seed, index, '传承'))
export const exploreText = (world, n) => `你${pick(approaches, n)}，踏入${world.site}，${pick(finds, hash(n, 2))}。`
export const fightText = (world, won, n) => `与${world.enemy}交手，${pick(won ? victories : retreats, n)}。`
export function equipment(seed, stage, slot, cycle, rare = false, forged = false, phase = 0) {
  const n = hash(seed, stage, slot, cycle, forged)
  const effectiveStage = BigInt(stage + (rare ? 5 : 0))
  const timestamp = BigInt(cycle) * (forged ? 51000n : 21000n) + BigInt(phase)
  const score = effectiveStage * 18000000000000000n + timestamp * 2n + BigInt(forged)

  const rank = Math.floor(stage / 6) + (rare ? 3 : 0)
  const styles = ['斩星剑 飞雪剑 苍鳞剑 倚云剑', '鹤氅 流云袍 星蚕衣 玄鳞甲', '镇魂铃 纳雷鼎 混天印 明心镜', '须弥戒 藏星戒 流光戒 玄纹戒', '定神佩 青鸾佩 云纹佩 龙骨玦']
  return { name: pick(prefixes, n) + pick(styles[slot].split(' '), hash(n, 4)),
    score: score.toString(),
    rank, rare, stage, cycle, affix: rare ? '天授·' + pick(affixes, hash(n, 5)) : pick(affixes, hash(n, 5)) }
}

export function itemPower(item) {
  const coefficient = BigInt(item.rank + 1) * BigInt(item.rare ? 24 : 8) + BigInt(hash(item.affix) % 8)
  return { coefficient, exponent: Math.floor(item.stage / 8) }
}
