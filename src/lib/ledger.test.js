import { describe, it, expect } from 'vitest'
import { balance, daySummaries, recordsOn, periodStats, categoryExpenses, pendingAdvances, expectedCash } from './ledger.js'

const d = (amount, date) => ({ amount, date })
const e = (amount, date, category = 'food') => ({ amount, date, category })

describe('餘額', () => {
  it('沒有任何紀錄時為 0', () => {
    expect(balance([], [])).toBe(0)
  })

  it('只有存款時等於存款總和', () => {
    expect(balance([d(5000, '2026-09-01'), d(3000, '2026-09-10')], [])).toBe(8000)
  })

  it('只有消費時為負數', () => {
    expect(balance([], [e(120, '2026-09-19')])).toBe(-120)
  })

  it('存款減消費', () => {
    expect(balance([d(5000, '2026-09-01')], [e(120, '2026-09-19'), e(420, '2026-09-19')])).toBe(4460)
  })
})

describe('月曆每日小計', () => {
  const deposits = [d(5000, '2026-09-15'), d(1000, '2026-10-01')]
  const expenses = [
    e(120, '2026-09-19'), e(420, '2026-09-19', 'transport'),
    e(1860, '2026-09-18', 'home'), e(99, '2026-08-31'),
  ]

  it('只回傳該月有紀錄的日期', () => {
    const s = daySummaries(deposits, expenses, '2026-09')
    expect(Object.keys(s).sort()).toEqual(['2026-09-15', '2026-09-18', '2026-09-19'])
  })

  it('同一天多筆消費加總，存款另計', () => {
    const s = daySummaries(deposits, expenses, '2026-09')
    expect(s['2026-09-19']).toEqual({ expenseTotal: 540, depositTotal: 0 })
    expect(s['2026-09-15']).toEqual({ expenseTotal: 0, depositTotal: 5000 })
  })

  it('不會把 8/31 或 10/1 算進 9 月', () => {
    const s = daySummaries(deposits, expenses, '2026-09')
    expect(s['2026-08-31']).toBeUndefined()
    expect(s['2026-10-01']).toBeUndefined()
  })

  it('閏年 2/29 可以有紀錄', () => {
    const s = daySummaries([], [e(50, '2028-02-29')], '2028-02')
    expect(s['2028-02-29']).toEqual({ expenseTotal: 50, depositTotal: 0 })
  })
})

describe('某日紀錄', () => {
  const deposits = [{ id: 'd1', amount: 5000, date: '2026-09-19', created_at: '2026-09-19T01:00:00Z' }]
  const expenses = [
    { id: 'e1', amount: 120, date: '2026-09-19', category: 'food', created_at: '2026-09-19T00:30:00Z' },
    { id: 'e2', amount: 420, date: '2026-09-19', category: 'transport', created_at: '2026-09-19T03:00:00Z' },
    { id: 'e3', amount: 99, date: '2026-09-18', category: 'food', created_at: '2026-09-18T03:00:00Z' },
  ]

  it('混合存款與消費，依 created_at 由早到晚，並標記 kind', () => {
    const rows = recordsOn(deposits, expenses, '2026-09-19')
    expect(rows.map((r) => [r.kind, r.id])).toEqual([
      ['expense', 'e1'], ['deposit', 'd1'], ['expense', 'e2'],
    ])
  })

  it('沒有紀錄的日子回傳空陣列', () => {
    expect(recordsOn(deposits, expenses, '2026-09-01')).toEqual([])
  })
})

describe('統計區間', () => {
  const expenses = [
    e(120, '2026-09-19', 'food'), e(80, '2026-09-19', 'food'),
    e(420, '2026-09-19', 'transport'), e(1860, '2026-09-18', 'home'),
    e(99, '2026-08-31', 'food'), e(500, '2026-01-05', 'entertainment'),
    e(10, '2025-12-31', 'other'),
  ]

  it('日區間：只算那一天，trend 為 null', () => {
    const s = periodStats(expenses, { granularity: 'day', anchor: '2026-09-19' })
    expect(s.total).toBe(620)
    expect(s.trend).toBeNull()
  })

  it('分類彙總依金額降序，含筆數與佔比', () => {
    const s = periodStats(expenses, { granularity: 'day', anchor: '2026-09-19' })
    expect(s.byCategory).toEqual([
      { category: 'transport', count: 1, amount: 420, ratio: 420 / 620 },
      { category: 'food', count: 2, amount: 200, ratio: 200 / 620 },
    ])
  })

  it('月區間：trend 為該月每天，缺日補 0', () => {
    const s = periodStats(expenses, { granularity: 'month', anchor: '2026-09-19' })
    expect(s.total).toBe(2480)
    expect(s.trend).toHaveLength(30)
    expect(s.trend[17]).toEqual({ label: '18', amount: 1860 })
    expect(s.trend[18]).toEqual({ label: '19', amount: 620 })
    expect(s.trend[0]).toEqual({ label: '1', amount: 0 })
  })

  it('月區間：2 月閏年有 29 天', () => {
    const s = periodStats([], { granularity: 'month', anchor: '2028-02-10' })
    expect(s.trend).toHaveLength(29)
  })

  it('年區間：trend 為 12 個月，缺月補 0，不含去年 12/31', () => {
    const s = periodStats(expenses, { granularity: 'year', anchor: '2026-06-01' })
    expect(s.total).toBe(3079)
    expect(s.trend).toHaveLength(12)
    expect(s.trend[0]).toEqual({ label: '1月', amount: 500 })
    expect(s.trend[7]).toEqual({ label: '8月', amount: 99 })
    expect(s.trend[8]).toEqual({ label: '9月', amount: 2480 })
    expect(s.trend[11]).toEqual({ label: '12月', amount: 0 })
  })

  it('空區間：total 0、byCategory 空、trend 全 0', () => {
    const s = periodStats(expenses, { granularity: 'month', anchor: '2024-03-01' })
    expect(s.total).toBe(0)
    expect(s.byCategory).toEqual([])
    expect(s.trend.every((t) => t.amount === 0)).toBe(true)
  })

  it('佔比合計為 1', () => {
    const s = periodStats(expenses, { granularity: 'year', anchor: '2026-06-01' })
    const total = s.byCategory.reduce((acc, c) => acc + c.ratio, 0)
    expect(total).toBeCloseTo(1, 10)
  })
})

describe('分類消費清單', () => {
  const x = (id, amount, date, category, created_at) => ({ id, amount, date, category, created_at })
  const expenses = [
    x(1, 300, '2026-09-19', 'food', '2026-09-19T12:00:00Z'),
    x(2, 120, '2026-09-19', 'food', '2026-09-19T08:00:00Z'),
    x(3, 420, '2026-09-19', 'transport', '2026-09-19T09:00:00Z'),
    x(4, 80, '2026-09-02', 'food', '2026-09-02T10:00:00Z'),
    x(5, 99, '2026-08-31', 'food', '2026-08-31T10:00:00Z'),
    x(6, 50, '2026-01-05', 'food', '2026-01-05T10:00:00Z'),
    x(7, 10, '2025-12-31', 'food', '2025-12-31T10:00:00Z'),
  ]
  const ids = (list) => list.map((r) => r.id)

  it('日區間：只回傳那一天該分類的消費', () => {
    expect(ids(categoryExpenses(expenses, { granularity: 'day', anchor: '2026-09-19', category: 'food' }))).toEqual([2, 1])
  })

  it('月區間：依日期由早到晚，同日依 created_at，不含上個月最後一天', () => {
    expect(ids(categoryExpenses(expenses, { granularity: 'month', anchor: '2026-09-05', category: 'food' }))).toEqual([4, 2, 1])
  })

  it('年區間：不含去年 12/31', () => {
    expect(ids(categoryExpenses(expenses, { granularity: 'year', anchor: '2026-06-01', category: 'food' }))).toEqual([6, 5, 4, 2, 1])
  })

  it('不依賴輸入順序', () => {
    const shuffled = [...expenses].reverse()
    expect(ids(categoryExpenses(shuffled, { granularity: 'month', anchor: '2026-09-05', category: 'food' }))).toEqual([4, 2, 1])
  })

  it('該分類在區間內沒有消費時回傳空陣列', () => {
    expect(categoryExpenses(expenses, { granularity: 'month', anchor: '2026-09-05', category: 'home' })).toEqual([])
  })

  it('筆數與金額和統計區間的分類彙總一致', () => {
    const period = { granularity: 'year', anchor: '2026-06-01' }
    for (const c of periodStats(expenses, period).byCategory) {
      const list = categoryExpenses(expenses, { ...period, category: c.category })
      expect(list).toHaveLength(c.count)
      expect(list.reduce((s, r) => s + r.amount, 0)).toBe(c.amount)
    }
  })
})

describe('待拿回的代墊', () => {
  const x = (id, amount, date, created_at, advanced_by = null, reimbursed_on = null) =>
    ({ id, amount, date, category: 'food', created_at, advanced_by, reimbursed_on })
  const expenses = [
    x(1, 300, '2026-09-19', '2026-09-19T12:00:00Z', 'amy'),
    x(2, 120, '2026-09-19', '2026-09-19T08:00:00Z', 'amy'),
    x(3, 420, '2026-09-18', '2026-09-20T09:00:00Z', 'amy'),
    x(4, 80, '2026-09-02', '2026-09-02T10:00:00Z', 'bob'),
    x(5, 99, '2026-09-01', '2026-09-01T10:00:00Z', 'bob', '2026-09-05'),
    x(6, 50, '2026-09-01', '2026-09-01T11:00:00Z'),
  ]
  const shape = (p) => p.groups.map((g) => [g.memberId, g.total, g.records.map((r) => r.id)])

  it('沒有代墊或全部已拿回時為空', () => {
    const empty = { count: 0, total: 0, groups: [] }
    expect(pendingAdvances([])).toEqual(empty)
    expect(pendingAdvances([expenses[4], expenses[5]])).toEqual(empty)
  })

  it('兩人都有時依代墊人分組並各自合計，組內依日期、再依 created_at', () => {
    const p = pendingAdvances(expenses)
    expect(p.count).toBe(4)
    expect(p.total).toBe(920)
    expect(shape(p)).toEqual([['amy', 840, [3, 2, 1]], ['bob', 80, [4]]])
  })

  it('組與組內的順序不受輸入順序影響', () => {
    expect(shape(pendingAdvances([...expenses].reverse()))).toEqual([['amy', 840, [3, 2, 1]], ['bob', 80, [4]]])
  })
})

describe('錢包應有現金', () => {
  const adv = (amount, reimbursed_on = null) =>
    ({ ...e(amount, '2026-09-19'), created_at: '2026-09-19T08:00:00Z', advanced_by: 'amy', reimbursed_on })

  it('沒有代墊時等於餘額，沒有紀錄時為 0', () => {
    expect(expectedCash([], [])).toBe(0)
    expect(expectedCash([d(5000, '2026-09-01')], [e(120, '2026-09-19')])).toBe(4880)
  })

  it('只加回未拿回的代墊', () => {
    expect(expectedCash([d(5000, '2026-09-01')], [e(120, '2026-09-19'), adv(300), adv(80, '2026-09-20')])).toBe(4800)
  })

  it('餘額為負時照樣計算', () => {
    expect(expectedCash([d(100, '2026-09-01')], [e(150, '2026-09-19'), adv(300)])).toBe(-50)
  })
})

describe('代墊不影響餘額與統計', () => {
  it('同一批消費不論共同錢包付款、未拿回或已拿回，balance 與 periodStats 都相同', () => {
    const deposits = [d(1000, '2026-09-01')]
    const period = { granularity: 'month', anchor: '2026-09-19' }
    const variants = [
      { advanced_by: null, reimbursed_on: null },
      { advanced_by: 'amy', reimbursed_on: null },
      { advanced_by: 'amy', reimbursed_on: '2026-09-20' },
    ]
    for (const v of variants) {
      const expenses = [{ ...e(300, '2026-09-19'), ...v }, e(100, '2026-09-18', 'home')]
      expect(balance(deposits, expenses)).toBe(600)
      const s = periodStats(expenses, period)
      expect(s.total).toBe(400)
      expect(s.byCategory).toEqual([
        { category: 'food', count: 1, amount: 300, ratio: 0.75 },
        { category: 'home', count: 1, amount: 100, ratio: 0.25 },
      ])
      expect(s.trend[18]).toEqual({ label: '19', amount: 300 })
    }
  })
})
