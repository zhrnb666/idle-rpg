const units = ['', '万', '亿', '万亿', '京', '垓', '秭', '穰', '沟', '涧', '正', '载', '极', '恒河沙', '阿僧祇', '那由他', '不可思议', '无量大数']
const plain = new Intl.NumberFormat('zh-Hans')

export function formatCount(value) {
  const coefficient = typeof value === 'object' ? value.coefficient : BigInt(value)
  const exponent = typeof value === 'object' ? value.exponent : 0
  if (!coefficient) return '0'

  const sign = coefficient < 0n ? '−' : ''
  const digits = (coefficient < 0n ? -coefficient : coefficient).toString()
  const length = digits.length + exponent
  const group = Math.floor((length - 1) / 4)
  if (group === 0) return sign + plain.format(Number(digits.padEnd(length, '0')))
  if (group >= units.length) return `${sign}${digits.padEnd(4, '0').slice(0, 4)}…（${plain.format(length)} 位）`

  const wholeLength = length - group * 4
  const prefix = digits.padEnd(wholeLength + 2, '0')
  const whole = prefix.slice(0, wholeLength)
  const fraction = prefix.slice(wholeLength, wholeLength + 2).replace(/0+$/, '')
  return `${sign}${whole}${fraction ? '.' + fraction : ''} ${units[group]}`
}
