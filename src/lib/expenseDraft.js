// 消費草稿：AI 開關決策、收據辨識結果整理、重複發票、存檔欄位。
// 純函式，沒有 Vue 或 Supabase 依賴；規則見 docs/spec.md「收據辨識與 AI 分類」。

const str = (v) => {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s === '' ? null : s
}

const nonNegInt = (v) => (Number.isInteger(v) && v >= 0 ? v : null)

const validDate = (v) => {
  const s = str(v)
  const m = s && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(y, mo - 1, d))
  const ok = t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d
  return ok ? s : null
}

const validDateTime = (v) => {
  const s = str(v)
  if (!s || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return null
  return Number.isNaN(Date.parse(s)) ? null : s
}

const cleanInvoiceNo = (v) => {
  const s = typeof v === 'string' ? v.replace(/[\s-]/g, '').toUpperCase() : ''
  return /^[A-Z]{2}\d{8}$/.test(s) ? s : null
}

const cleanTaxId = (v) => {
  const s = str(v)
  return s && /^\d{8}$/.test(s) ? s : null
}

const cleanItem = (it) => {
  const name = it && typeof it === 'object' ? str(it.name) : null
  if (!name) return null
  return {
    name,
    qty: Number.isInteger(it.qty) && it.qty > 0 ? it.qty : 1,
    unitPrice: nonNegInt(it.unitPrice),
    amount: nonNegInt(it.amount),
  }
}

export function decideSave({ aiOn, note }) {
  if (!aiOn) return { action: 'save-manual' }
  if (typeof note !== 'string' || note.trim() === '') return { action: 'need-note' }
  return { action: 'call-ai' }
}

export function normalizeExtraction(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  if (!Number.isInteger(r.amount) || r.amount <= 0) return { ok: false, reason: 'amount' }
  return {
    ok: true,
    draft: {
      amount: r.amount,
      date: validDate(r.date),
      purchasedAt: validDateTime(r.purchasedAt),
      merchant: str(r.merchant),
      invoiceNo: cleanInvoiceNo(r.invoiceNo),
      sellerTaxId: cleanTaxId(r.sellerTaxId),
      subtotal: nonNegInt(r.subtotal),
      tax: nonNegInt(r.tax),
      paymentMethod: str(r.paymentMethod),
      items: (Array.isArray(r.items) ? r.items : []).map(cleanItem).filter(Boolean),
    },
  }
}

export function findDuplicateInvoice(expenses, invoiceNo) {
  const no = cleanInvoiceNo(invoiceNo)
  if (!no) return null
  return expenses.find((e) => cleanInvoiceNo(e.invoice_no) === no) ?? null
}

export function toExpensePayload(draft, { amount, category, categorySource, aiModel, date, source, note, raw }) {
  const payload = {
    amount: amount ?? draft?.amount,
    date,
    category,
    category_source: categorySource ?? 'manual',
    note: str(note),
    source: draft ? (source ?? 'receipt') : 'manual',
  }
  if (aiModel) payload.ai_model = aiModel
  if (!draft) return payload
  return {
    ...payload,
    purchased_at: draft.purchasedAt,
    merchant: draft.merchant,
    invoice_no: draft.invoiceNo,
    seller_tax_id: draft.sellerTaxId,
    subtotal: draft.subtotal,
    tax: draft.tax,
    payment_method: draft.paymentMethod,
    items: draft.items.map((i) => ({ name: i.name, qty: i.qty, unit_price: i.unitPrice, amount: i.amount })),
    raw_extract: raw ?? null,
  }
}

// 編輯既有消費：沒改分類保留原來源，改了就是手動（AI 標示消失）
export function categorySourceOnEdit({ originalCategory, originalSource, category }) {
  return category === originalCategory ? (originalSource ?? 'manual') : 'manual'
}

// 存檔時的代墊欄位。record 是目前的消費，新增時為空。
// 編輯時付款選項與拿回狀態都沒變就回空物件，不送這兩欄，避免蓋掉另一位成員剛標記的已拿回；
// 有變時（換付款選項或改回未拿回）一律清除拿回日期
export function advanceFields({ advancedBy, reimbursed, record }) {
  const advanced_by = advancedBy ?? null
  const undone = !!record?.reimbursed_on && !reimbursed
  if (record && (record.advanced_by ?? null) === advanced_by && !undone) return {}
  return { advanced_by, reimbursed_on: null }
}

// 已拿回的代墊改了金額或付款選項時，存檔前要提醒確認錢包現金
export function needsReimbursedWarning(record, { amount, advancedBy }) {
  if (!record?.reimbursed_on) return false
  return amount !== record.amount || (advancedBy ?? null) !== record.advanced_by
}

// 收據的主要購買物：依各分類的正金額加總取最大；平手取收據上先出現的分類。
// 全部品項都沒有正金額時，改比品項數量。沒有品項回 null。
export function mainPurchaseCategory(items) {
  // Map 保留插入順序，即各分類在收據上首次出現的順序
  const amounts = new Map()
  const counts = new Map()
  let anyAmount = false
  for (const { category, amount } of items) {
    const usable = Number.isFinite(amount) && amount > 0 ? amount : 0
    if (usable > 0) anyAmount = true
    amounts.set(category, (amounts.get(category) ?? 0) + usable)
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  const scores = anyAmount ? amounts : counts
  let best = null
  for (const [category, score] of scores) {
    // 嚴格大於，平手時保留先出現的分類
    if (best === null || score > scores.get(best)) best = category
  }
  return best
}
