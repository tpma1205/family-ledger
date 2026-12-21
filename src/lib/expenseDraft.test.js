import { describe, it, expect } from 'vitest'
import { advanceFields, categorySourceOnEdit, decideSave, normalizeExtraction, findDuplicateInvoice, mainPurchaseCategory, needsReimbursedWarning, planItemClassification, toExpensePayload } from './expenseDraft.js'

describe('決定存檔動作', () => {
  it('AI 關閉時直接手動存檔，內容空白也可以', () => {
    expect(decideSave({ aiOn: false, note: '' })).toEqual({ action: 'save-manual' })
    expect(decideSave({ aiOn: false, note: '午餐' })).toEqual({ action: 'save-manual' })
  })

  it('AI 開啟且內容有文字時呼叫 AI', () => {
    expect(decideSave({ aiOn: true, note: '午餐' })).toEqual({ action: 'call-ai' })
  })

  it('AI 開啟但內容為空、只有空白或換行時要求填內容', () => {
    for (const note of ['', '   ', '\n\t ', null, undefined]) {
      expect(decideSave({ aiOn: true, note })).toEqual({ action: 'need-note' })
    }
  })

  it('AI 開啟且收據有品項時依品項判斷，內容空白也可以', () => {
    const items = [{ name: '御飯糰', amount: 70 }, { name: '洗衣精', amount: 199 }]
    for (const note of ['', null, '全家']) {
      const decision = decideSave({ aiOn: true, note, items })
      expect(decision.action).toBe('classify-items')
      expect(decision.plan.names).toEqual(['御飯糰', '洗衣精'])
    }
  })

  it('可送的品項超過 60 項改依內容判斷，內容空白時要求填內容', () => {
    const make = (n) => Array.from({ length: n }, (_, i) => ({ name: `品項${i + 1}`, amount: 10 }))
    expect(decideSave({ aiOn: true, note: '', items: make(60) }).plan.names).toHaveLength(60)
    expect(decideSave({ aiOn: true, note: '好市多', items: make(61) })).toEqual({ action: 'call-ai' })
    expect(decideSave({ aiOn: true, note: ' ', items: make(61) })).toEqual({ action: 'need-note' })
  })

  it('品項全是折扣或品名空白時，沒有可送的品項，改依內容判斷', () => {
    const items = [{ name: '折價券', amount: -50 }, { name: '  ', amount: 30 }]
    expect(decideSave({ aiOn: true, note: '全聯', items })).toEqual({ action: 'call-ai' })
    expect(decideSave({ aiOn: true, note: '', items })).toEqual({ action: 'need-note' })
  })

  it('沒有品項或 AI 關閉時照舊', () => {
    expect(decideSave({ aiOn: true, note: '', items: [] })).toEqual({ action: 'need-note' })
    expect(decideSave({ aiOn: true, note: '午餐', items: [] })).toEqual({ action: 'call-ai' })
    expect(decideSave({ aiOn: false, note: '', items: [{ name: '御飯糰', amount: 70 }] })).toEqual({ action: 'save-manual' })
  })
})

describe('收據品項送 AI 與選出主要購買物', () => {
  it('依收據順序送出品名，Jev 的分類對回各品項金額，選出主要購買物', () => {
    const plan = planItemClassification([
      { name: '御飯糰', amount: 70 },
      { name: '洗衣精', amount: 199 },
      { name: '牛奶', amount: 89 },
    ])
    expect(plan.names).toEqual(['御飯糰', '洗衣精', '牛奶'])
    expect(plan.pickCategory(['food', 'home', 'food'])).toBe('home')
  })

  it('折扣（負數金額）不送給 Jev，也不算進品項數量', () => {
    const plan = planItemClassification([
      { name: '衛生紙', amount: null },
      { name: '折價券', amount: -20 },
      { name: '可樂', amount: null },
      { name: '會員折扣', amount: -5 },
      { name: '餅乾', amount: null },
    ])
    expect(plan.names).toEqual(['衛生紙', '可樂', '餅乾'])
    // 三項都沒有金額，比數量：food 兩項勝 home 一項；折扣若被算進 home 就會平手
    expect(plan.pickCategory(['home', 'food', 'food'])).toBe('food')
  })

  it('品名空白、不是文字或截斷後變空白的品項不送出（函式會拒收整個請求）', () => {
    const plan = planItemClassification([
      { name: '  ', amount: 500 },
      { name: null, amount: 500 },
      { name: ' 洗髮精 ', amount: 199 },
    ])
    expect(plan.names).toEqual(['洗髮精'])
    expect(plan.pickCategory(['home'])).toBe('home')
  })

  it('品名超過 80 字時截到 80 字送出', () => {
    const plan = planItemClassification([{ name: '豆'.repeat(85), amount: 10 }])
    expect(plan.names).toEqual(['豆'.repeat(80)])
  })

  it('截斷不切開罕用字（兩個 UTF-16 單位的字），截斷後的尾端空白也去掉', () => {
    // 79 個「豆」後接「𩸽」：第 80、81 個單位是同一個字，整個字丟掉
    expect(planItemClassification([{ name: '豆'.repeat(79) + '𩸽魚', amount: 10 }]).names).toEqual(['豆'.repeat(79)])
    expect(planItemClassification([{ name: 'a'.repeat(79) + ' bc', amount: 10 }]).names).toEqual(['a'.repeat(79)])
  })

  it('可送的品項是 60 項時照送，折扣不占名額；超過 60 項或一項都沒有時回 null', () => {
    const make = (n) => Array.from({ length: n }, (_, i) => ({ name: `品項${i + 1}`, amount: 10 }))
    expect(planItemClassification([...make(60), { name: '折扣', amount: -10 }]).names).toHaveLength(60)
    expect(planItemClassification(make(61))).toBeNull()
    expect(planItemClassification([{ name: '折扣', amount: -10 }])).toBeNull()
    expect(planItemClassification([])).toBeNull()
    expect(planItemClassification(undefined)).toBeNull()
  })
})

describe('整理辨識結果', () => {
  const full = {
    amount: 245, date: '2026-09-19', purchasedAt: '2026-09-19T12:34:00+08:00',
    merchant: ' 全家便利商店 ', invoiceNo: 'ab-12345678', sellerTaxId: '12345678',
    subtotal: 233, tax: 12, paymentMethod: '現金',
    items: [{ name: '御飯糰', qty: 2, unitPrice: 35, amount: 70 }],
  }

  it('完整合法輸入整理後通過', () => {
    expect(normalizeExtraction(full)).toEqual({
      ok: true,
      draft: { ...full, merchant: '全家便利商店', invoiceNo: 'AB12345678' },
    })
  })

  it('金額不是正整數時失敗', () => {
    for (const amount of [0, -5, 12.5, '245', null, undefined, NaN]) {
      expect(normalizeExtraction({ ...full, amount })).toEqual({ ok: false, reason: 'amount' })
    }
  })

  it('輸入不是物件時也回報金額錯誤', () => {
    expect(normalizeExtraction(null)).toEqual({ ok: false, reason: 'amount' })
  })

  it('只有金額時其餘欄位為 null、品項為空陣列', () => {
    expect(normalizeExtraction({ amount: 80 })).toEqual({
      ok: true,
      draft: {
        amount: 80, date: null, purchasedAt: null, merchant: null, invoiceNo: null,
        sellerTaxId: null, subtotal: null, tax: null, paymentMethod: null, items: [],
      },
    })
  })

  it('發票號碼去掉空白與連字號並轉大寫，格式不符變 null', () => {
    expect(normalizeExtraction({ amount: 1, invoiceNo: ' ab - 12345678 ' }).draft.invoiceNo).toBe('AB12345678')
    expect(normalizeExtraction({ amount: 1, invoiceNo: 'A12345678' }).draft.invoiceNo).toBeNull()
    expect(normalizeExtraction({ amount: 1, invoiceNo: 'AB1234567' }).draft.invoiceNo).toBeNull()
  })

  it('統編必須剛好 8 位數字', () => {
    expect(normalizeExtraction({ amount: 1, sellerTaxId: '1234567' }).draft.sellerTaxId).toBeNull()
    expect(normalizeExtraction({ amount: 1, sellerTaxId: '123456789' }).draft.sellerTaxId).toBeNull()
    expect(normalizeExtraction({ amount: 1, sellerTaxId: '1234567a' }).draft.sellerTaxId).toBeNull()
  })

  it('不存在的日期與壞掉的時間變 null', () => {
    expect(normalizeExtraction({ amount: 1, date: '2026-02-30' }).draft.date).toBeNull()
    expect(normalizeExtraction({ amount: 1, date: '2028-02-29' }).draft.date).toBe('2028-02-29')
    expect(normalizeExtraction({ amount: 1, date: '2026/09/19' }).draft.date).toBeNull()
    expect(normalizeExtraction({ amount: 1, purchasedAt: '昨天中午' }).draft.purchasedAt).toBeNull()
  })

  it('銷售額與稅額必須是非負整數', () => {
    const d = normalizeExtraction({ amount: 1, subtotal: -1, tax: 1.5 }).draft
    expect(d.subtotal).toBeNull()
    expect(d.tax).toBeNull()
    expect(normalizeExtraction({ amount: 1, tax: 0 }).draft.tax).toBe(0)
  })

  it('空字串視為 null', () => {
    const d = normalizeExtraction({ amount: 1, merchant: '   ', paymentMethod: '' }).draft
    expect(d.merchant).toBeNull()
    expect(d.paymentMethod).toBeNull()
  })

  it('品項：數量預設 1、壞欄位變 null、沒有名稱的整項丟棄', () => {
    const { draft } = normalizeExtraction({
      amount: 100,
      items: [
        { name: '茶', unitPrice: 25, amount: 25 },
        { name: ' 麵包 ', qty: 2, unitPrice: -1, amount: 'x' },
        { name: '', qty: 1, unitPrice: 10, amount: 10 },
        { qty: 1, amount: 10 },
        null,
      ],
    })
    expect(draft.items).toEqual([
      { name: '茶', qty: 1, unitPrice: 25, amount: 25 },
      { name: '麵包', qty: 2, unitPrice: null, amount: null },
    ])
  })

  it('品項金額：折扣的負數保留，小數四捨五入成整數；銷售額與稅額規則不變', () => {
    const { draft } = normalizeExtraction({
      amount: 100,
      subtotal: 95.5,
      tax: -1,
      items: [
        { name: '鮮奶', amount: 89.6 },
        { name: '麵包', amount: 35.4 },
        { name: '折價券', amount: -50 },
        { name: '會員折扣', amount: -0.4 },
        { name: '贈品', amount: Infinity },
      ],
    })
    expect(draft.items.map((i) => i.amount)).toEqual([90, 35, -50, 0, null])
    expect(draft.subtotal).toBeNull()
    expect(draft.tax).toBeNull()
  })
})

describe('找重複發票', () => {
  const expenses = [
    { id: 1, invoice_no: null },
    { id: 2, invoice_no: 'AB12345678' },
    { id: 3 },
  ]

  it('有相同發票號碼時回傳該筆消費', () => {
    expect(findDuplicateInvoice(expenses, 'AB12345678')).toBe(expenses[1])
  })

  it('大小寫與連字號不同但同號仍算重複', () => {
    expect(findDuplicateInvoice(expenses, 'ab-12345678')).toBe(expenses[1])
  })

  it('沒有重複時回 null', () => {
    expect(findDuplicateInvoice(expenses, 'CD87654321')).toBeNull()
  })

  it('號碼為空或格式不符時一律回 null，不會誤配 null 號碼的消費', () => {
    for (const no of [null, undefined, '', '  ', 'xyz']) {
      expect(findDuplicateInvoice(expenses, no)).toBeNull()
    }
  })

  it('沒有任何消費時回 null', () => {
    expect(findDuplicateInvoice([], 'AB12345678')).toBeNull()
  })
})

describe('組成存檔欄位', () => {
  it('手動消費只輸出手動欄位', () => {
    expect(toExpensePayload(null, {
      amount: 120, category: 'food', categorySource: 'manual', date: '2026-09-19', note: '午餐',
    })).toEqual({
      amount: 120, date: '2026-09-19', category: 'food', category_source: 'manual',
      note: '午餐', source: 'manual',
    })
  })

  it('手動消費由 AI 分類時帶上模型名稱', () => {
    expect(toExpensePayload(null, {
      amount: 120, category: 'food', categorySource: 'ai', aiModel: 'jev-1', date: '2026-09-19', note: '午餐',
    })).toMatchObject({ category_source: 'ai', ai_model: 'jev-1', source: 'manual' })
  })

  it('收據消費帶上全部收據欄位並改用 snake_case', () => {
    const draft = normalizeExtraction({
      amount: 245, date: '2026-09-19', purchasedAt: '2026-09-19T12:34:00+08:00',
      merchant: '全家', invoiceNo: 'AB12345678', sellerTaxId: '12345678',
      subtotal: 233, tax: 12, paymentMethod: '現金',
      items: [{ name: '御飯糰', qty: 2, unitPrice: 35, amount: 70 }],
    }).draft
    expect(toExpensePayload(draft, {
      category: 'food', categorySource: 'ai', aiModel: 'jev-1',
      date: '2026-09-20', source: 'receipt', note: '全家',
      raw: { merchant: '全家' },
    })).toEqual({
      amount: 245, date: '2026-09-20', category: 'food', category_source: 'ai', ai_model: 'jev-1',
      note: '全家', source: 'receipt',
      purchased_at: '2026-09-19T12:34:00+08:00', merchant: '全家',
      invoice_no: 'AB12345678', seller_tax_id: '12345678', subtotal: 233, tax: 12,
      payment_method: '現金',
      items: [{ name: '御飯糰', qty: 2, unit_price: 35, amount: 70 }],
      raw_extract: { merchant: '全家' },
    })
  })

  it('預覽中成員改過金額時以 options.amount 為準；內容空白存成 null', () => {
    const draft = normalizeExtraction({ amount: 245 }).draft
    const p = toExpensePayload(draft, {
      amount: 250, category: 'other', categorySource: 'manual', date: '2026-09-19', source: 'receipt', note: '  ',
    })
    expect(p.amount).toBe(250)
    expect(p.note).toBeNull()
    expect(p.date).toBe('2026-09-19')
  })
})

describe('編輯消費時的分類來源', () => {
  it('沒改分類就保留原來源', () => {
    expect(categorySourceOnEdit({ originalCategory: 'food', originalSource: 'ai', category: 'food' })).toBe('ai')
    expect(categorySourceOnEdit({ originalCategory: 'food', originalSource: 'manual', category: 'food' })).toBe('manual')
  })

  it('改了分類就變手動', () => {
    expect(categorySourceOnEdit({ originalCategory: 'food', originalSource: 'ai', category: 'home' })).toBe('manual')
  })
})

describe('代墊欄位', () => {
  const pending = { advanced_by: 'amy', reimbursed_on: null }
  const done = { advanced_by: 'amy', reimbursed_on: '2026-09-20' }

  it('新增時依付款選項填代墊人，拿回日期為 null', () => {
    expect(advanceFields({ advancedBy: null, reimbursed: false })).toEqual({ advanced_by: null, reimbursed_on: null })
    expect(advanceFields({ advancedBy: 'amy', reimbursed: false, record: null })).toEqual({ advanced_by: 'amy', reimbursed_on: null })
  })

  it('編輯時付款選項與拿回狀態都沒變，就不輸出任何欄位', () => {
    expect(advanceFields({ advancedBy: 'amy', reimbursed: true, record: done })).toEqual({})
    expect(advanceFields({ advancedBy: 'amy', reimbursed: false, record: pending })).toEqual({})
    expect(advanceFields({ advancedBy: null, reimbursed: false, record: { advanced_by: null, reimbursed_on: null } })).toEqual({})
  })

  it('改回未拿回時清除拿回日期', () => {
    expect(advanceFields({ advancedBy: 'amy', reimbursed: false, record: done })).toEqual(pending)
  })

  it('改成另一位代墊人時清除拿回日期', () => {
    expect(advanceFields({ advancedBy: 'bob', reimbursed: true, record: done })).toEqual({ advanced_by: 'bob', reimbursed_on: null })
  })

  it('改為共同錢包時代墊人與拿回日期都清除', () => {
    expect(advanceFields({ advancedBy: null, reimbursed: true, record: done })).toEqual({ advanced_by: null, reimbursed_on: null })
  })

  it('由共同錢包改為代墊時，拿回日期為 null', () => {
    expect(advanceFields({ advancedBy: 'amy', reimbursed: false, record: { advanced_by: null, reimbursed_on: null } })).toEqual(pending)
  })
})

describe('已拿回代墊的提醒', () => {
  const done = { amount: 300, date: '2026-09-19', advanced_by: 'amy', reimbursed_on: '2026-09-20' }

  it('改金額時提醒', () => {
    expect(needsReimbursedWarning(done, { amount: 350, advancedBy: 'amy' })).toBe(true)
  })

  it('改成共同錢包或另一位代墊人時提醒', () => {
    expect(needsReimbursedWarning(done, { amount: 300, advancedBy: null })).toBe(true)
    expect(needsReimbursedWarning(done, { amount: 300, advancedBy: 'bob' })).toBe(true)
  })

  it('金額與付款選項都沒變時不提醒（只改日期、內容、分類或改回未拿回）', () => {
    expect(needsReimbursedWarning(done, { amount: 300, advancedBy: 'amy' })).toBe(false)
  })

  it('未拿回的代墊、共同錢包付款與新增的消費都不提醒', () => {
    const change = { amount: 350, advancedBy: 'bob' }
    expect(needsReimbursedWarning({ ...done, reimbursed_on: null }, change)).toBe(false)
    expect(needsReimbursedWarning({ ...done, advanced_by: null, reimbursed_on: null }, change)).toBe(false)
    expect(needsReimbursedWarning(null, change)).toBe(false)
    expect(needsReimbursedWarning(undefined, change)).toBe(false)
  })
})

describe('主要購買物', () => {
  it('只有一個分類時回傳該分類', () => {
    expect(mainPurchaseCategory([
      { category: 'food', amount: 35 },
      { category: 'food', amount: 50 },
    ])).toBe('food')
  })

  it('混合分類時取金額加總最大的分類，即使品項較少', () => {
    expect(mainPurchaseCategory([
      { category: 'food', amount: 30 },
      { category: 'home', amount: 199 },
      { category: 'food', amount: 45 },
      { category: 'food', amount: 60 },
    ])).toBe('home')
  })

  it('折扣的負數金額不計入，不會把該分類的加總拉低', () => {
    expect(mainPurchaseCategory([
      { category: 'food', amount: 120 },
      { category: 'home', amount: 100 },
      { category: 'food', amount: -50 },
    ])).toBe('food')
  })

  it('讀不到金額的品項不計入，其他品項照金額比較', () => {
    expect(mainPurchaseCategory([
      { category: 'food', amount: null },
      { category: 'food', amount: null },
      { category: 'home', amount: 80 },
    ])).toBe('home')
  })

  it('所有品項都沒有可用金額時改比品項數量', () => {
    expect(mainPurchaseCategory([
      { category: 'home', amount: null },
      { category: 'food', amount: null },
      { category: 'food', amount: -20 },
    ])).toBe('food')
  })

  it('金額相同時取收據上先出現的分類', () => {
    expect(mainPurchaseCategory([
      { category: 'home', amount: 50 },
      { category: 'food', amount: 60 },
      { category: 'home', amount: 10 },
    ])).toBe('home')
  })

  it('比金額時，平手看哪個分類先出現有金額的品項，不看沒有金額的品項', () => {
    expect(mainPurchaseCategory([
      { category: 'home', amount: null },
      { category: 'clothing', amount: -30 },
      { category: 'food', amount: 50 },
      { category: 'home', amount: 50 },
      { category: 'clothing', amount: 50 },
    ])).toBe('food')
  })

  it('沒有可用金額且品項數量相同時取先出現的分類', () => {
    expect(mainPurchaseCategory([
      { category: 'transport', amount: null },
      { category: 'food', amount: null },
    ])).toBe('transport')
  })

  it('沒有品項時回傳 null', () => {
    expect(mainPurchaseCategory([])).toBeNull()
  })
})
