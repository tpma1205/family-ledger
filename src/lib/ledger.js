// 純函式領域模組：輸入存款與消費陣列，輸出餘額與各種彙總。
// 紀錄的 date 一律是 'YYYY-MM-DD' 字串，不涉時區。

export const sum = (records) => records.reduce((total, r) => total + r.amount, 0)

const byDateThenCreated = (a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)

// 餘額 = Σ存款 − Σ消費
export function balance(deposits, expenses) {
  return sum(deposits) - sum(expenses)
}

// 未拿回的代墊，依代墊人分組；組依 memberId 排序，組內依日期、再依建立時間由早到晚
export function pendingAdvances(expenses) {
  const pending = expenses.filter((r) => r.advanced_by && !r.reimbursed_on).sort(byDateThenCreated)
  const memberIds = [...new Set(pending.map((r) => r.advanced_by))].sort()
  const groups = memberIds.map((memberId) => {
    const records = pending.filter((r) => r.advanced_by === memberId)
    return { memberId, total: sum(records), records }
  })
  return { count: pending.length, total: sum(pending), groups }
}

// 錢包應有現金 = 餘額 + 未拿回的代墊合計
export function expectedCash(deposits, expenses) {
  return balance(deposits, expenses) + pendingAdvances(expenses).total
}

// 某月（'YYYY-MM'）每天的消費小計與存款小計，只包含有紀錄的日期
export function daySummaries(deposits, expenses, yearMonth) {
  const inMonth = (r) => r.date.startsWith(yearMonth + '-')
  const summaries = {}
  const entry = (date) => (summaries[date] ??= { expenseTotal: 0, depositTotal: 0 })
  for (const r of expenses.filter(inMonth)) entry(r.date).expenseTotal += r.amount
  for (const r of deposits.filter(inMonth)) entry(r.date).depositTotal += r.amount
  return summaries
}

// 某一天的所有紀錄，存款與消費混排，依建立時間由早到晚
export function recordsOn(deposits, expenses, date) {
  const tag = (kind) => (r) => ({ ...r, kind })
  return [
    ...deposits.filter((r) => r.date === date).map(tag('deposit')),
    ...expenses.filter((r) => r.date === date).map(tag('expense')),
  ].sort((a, b) => a.created_at.localeCompare(b.created_at))
}

const daysInMonth = (year, month) => new Date(year, month, 0).getDate() // month 1-12

// 統計區間內的消費：以 anchor（'YYYY-MM-DD'）為錨點，粒度為 day / month / year
function inPeriod(expenses, { granularity, anchor }) {
  const prefix = { day: anchor, month: anchor.slice(0, 7), year: anchor.slice(0, 4) }[granularity]
  return expenses.filter((r) => r.date.startsWith(prefix))
}

// 統計區間的總額、分類彙總與趨勢
export function periodStats(expenses, { granularity, anchor }) {
  const records = inPeriod(expenses, { granularity, anchor })
  const total = sum(records)

  const byCategoryMap = {}
  for (const r of records) {
    const c = (byCategoryMap[r.category] ??= { category: r.category, count: 0, amount: 0 })
    c.count += 1
    c.amount += r.amount
  }
  const byCategory = Object.values(byCategoryMap)
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({ ...c, ratio: c.amount / total }))

  return { total, byCategory, trend: trendFor(records, granularity, anchor) }
}

// 分類消費清單：某分類在統計區間內的消費，依日期、再依建立時間由早到晚
export function categoryExpenses(expenses, { granularity, anchor, category }) {
  return inPeriod(expenses, { granularity, anchor })
    .filter((r) => r.category === category)
    .sort(byDateThenCreated)
}

// 月 → 每天一根；年 → 每月一根；日 → 無趨勢
function trendFor(records, granularity, anchor) {
  if (granularity === 'day') return null
  const year = Number(anchor.slice(0, 4))
  if (granularity === 'month') {
    const month = Number(anchor.slice(5, 7))
    const buckets = Array.from({ length: daysInMonth(year, month) }, (_, i) => ({ label: String(i + 1), amount: 0 }))
    for (const r of records) buckets[Number(r.date.slice(8, 10)) - 1].amount += r.amount
    return buckets
  }
  const buckets = Array.from({ length: 12 }, (_, i) => ({ label: `${i + 1}月`, amount: 0 }))
  for (const r of records) buckets[Number(r.date.slice(5, 7)) - 1].amount += r.amount
  return buckets
}
