import { format, addMonths, addYears, addDays } from 'date-fns'

export const todayStr = () => format(new Date(), 'yyyy-MM-dd')
export const toYearMonth = (dateStr) => dateStr.slice(0, 7)

const parse = (dateStr) => {
  const [y, m, d = 1] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// 'YYYY-MM' → 該月月曆格子（週一起始），前後補空格
export function calendarCells(yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const days = new Date(y, m, 0).getDate()
  const lead = (first.getDay() + 6) % 7 // 週一 = 0
  const cells = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= days; d++) {
    cells.push(`${yearMonth}-${String(d).padStart(2, '0')}`)
  }
  while (cells.length % 7) cells.push(null)
  return cells
}

export const shiftMonth = (yearMonth, delta) => format(addMonths(parse(yearMonth), delta), 'yyyy-MM')
// 以下三個保留完整日期；月底會自動夾到目標月的最後一天（1/31 → 2/28）
export const shiftDay = (dateStr, delta) => format(addDays(parse(dateStr), delta), 'yyyy-MM-dd')
export const shiftMonthKeepDay = (dateStr, delta) => format(addMonths(parse(dateStr), delta), 'yyyy-MM-dd')
export const shiftYearKeepDay = (dateStr, delta) => format(addYears(parse(dateStr), delta), 'yyyy-MM-dd')

// 中文顯示
export const formatYearMonth = (yearMonth) => {
  const [y, m] = yearMonth.split('-')
  return `${y} 年 ${Number(m)} 月`
}
export const formatDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-')
  return `${y} 年 ${Number(m)} 月 ${Number(d)} 日`
}
export const formatMonthDay = (dateStr) => {
  const [, m, d] = dateStr.split('-')
  return `${Number(m)} 月 ${Number(d)} 日`
}
export const formatShortDate = (dateStr) => {
  const [, m, d] = dateStr.split('-')
  return `${Number(m)}/${Number(d)}`
}

// ISO 時間 → 台北時間顯示（例：2026/03/05 14:30）；空值或無法解析回傳 null
// 用 formatToParts 自己組字串：不同 ICU 版本的 toLocaleString 分隔字元不一（可能是細空白），午夜也可能出現 24
const TAIPEI = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
export const fmtPurchasedAt = (iso) => {
  const t = iso && new Date(iso)
  if (!t || Number.isNaN(t.getTime())) return null
  const p = Object.fromEntries(TAIPEI.formatToParts(t).map(({ type, value }) => [type, value]))
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`
}
