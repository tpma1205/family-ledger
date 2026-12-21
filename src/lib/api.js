// 薄薄一層 Supabase CRUD。記錄者由資料庫預設 auth.uid() 填入，前端不送。
import { supabase } from './supabase.js'
import { normalizeExtraction } from './expenseDraft.js'
import { CATEGORIES } from './categories.js'

const FRIENDLY = '無法連線，請稍後再試'
export const DUPLICATE_INVOICE = '這張發票已記過'
const PAGE = 1000 // Supabase 單次回應上限，超過要分頁

function unwrap({ data, error }) {
  if (error) {
    console.error(error)
    // 發票號碼唯一索引是重複發票的最後防線
    if (error.code === '23505' && /invoice/i.test(`${error.message} ${error.details}`)) throw new Error(DUPLICATE_INVOICE)
    throw new Error(FRIENDLY)
  }
  return data
}

async function fetchAll(table) {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const page = await supabase.from(table).select('*').order('date').order('created_at').order('id').range(from, from + PAGE - 1).then(unwrap)
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

export async function listAll() {
  const [deposits, expenses, members] = await Promise.all([
    fetchAll('deposits'),
    fetchAll('expenses'),
    supabase.from('members').select('id, display_name').order('id').then(unwrap),
  ])
  return { deposits, expenses, members }
}

const table = (kind) => (kind === 'deposit' ? 'deposits' : 'expenses')

export async function createRecord(kind, fields) {
  return supabase.from(table(kind)).insert(fields).select().single().then(unwrap)
}

export async function updateRecord(kind, id, fields) {
  return supabase.from(table(kind)).update(fields).eq('id', id).select().single().then(unwrap)
}

export async function deleteRecord(kind, id) {
  return supabase.from(table(kind)).delete().eq('id', id).then(unwrap)
}

// 把多筆代墊一次標記為已拿回；已拿回的或不是代墊的不動，避免蓋掉原拿回日期。
// 回傳實際更新的列，筆數可能少於 ids（另一位成員已先更新）
export async function markReimbursed(ids, date) {
  return supabase
    .from('expenses')
    .update({ reimbursed_on: date })
    .in('id', ids)
    .not('advanced_by', 'is', null)
    .is('reimbursed_on', null)
    .select('id')
    .then(unwrap)
}

// ---- AI（Edge Function `ai`，契約見 .scratch/family-ledger/issues/10；classifyItems 見票 10 與 18） ----
// 用戶端逾時必須大於 Edge Function 自己的逾時，否則用戶端會先放棄、看不到函式回的 timeout：
// classify 函式 2500 ms < 此處 3000 ms；classifyItems 函式 7000 ms < 此處 8000 ms；extract 函式 20000 ms < 此處 25000 ms。
// 兩邊的數字在 supabase/functions/ai/index.ts 的 CLASSIFY_TIMEOUT_MS／CLASSIFY_ITEMS_TIMEOUT_MS／EXTRACT_TIMEOUT_MS，改一邊要一起改。
export const AI_TIMEOUT_MS = 3000
export const CLASSIFY_ITEMS_TIMEOUT_MS = 8000
export const EXTRACT_TIMEOUT_MS = 25000
const CATEGORY_KEYS = CATEGORIES.map((c) => c.key)

// 表單只需分辨「AI 失敗」；原因（逾時、未部署、非法回應…）只留在 console
export class AiError extends Error {
  constructor(reason) {
    super('AI 選擇失敗')
    this.name = 'AiError'
    this.reason = reason
  }
}

// 依內容請 Jev 選分類，回傳 { category, model }；任何錯誤或逾時都丟 AiError
export async function classifyNote(text) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS)
  try {
    const { data, error } = await supabase.functions.invoke('ai', {
      body: { action: 'classify', text },
      signal: controller.signal,
    })
    if (error) throw error
    if (!data || !CATEGORY_KEYS.includes(data.category)) throw new Error('invalid response')
    return { category: data.category, model: typeof data.model === 'string' ? data.model : null }
  } catch (e) {
    console.error(e)
    throw new AiError(controller.signal.aborted ? 'timeout' : 'failed')
  } finally {
    clearTimeout(timer)
  }
}

// 依收據品項名稱請 Jev 逐項選分類，回傳 { categories, model }，categories 與 names 一一對應；
// names 取自 expenseDraft.js 的 planItemClassification（已篩掉折扣與空白品名，筆數與字數在函式上限內）。任何錯誤或逾時都丟 AiError
export async function classifyItems(names) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CLASSIFY_ITEMS_TIMEOUT_MS)
  try {
    const { data, error } = await supabase.functions.invoke('ai', {
      body: { action: 'classifyItems', items: names },
      signal: controller.signal,
    })
    if (error) throw error
    const categories = data?.categories
    if (!Array.isArray(categories) || categories.length !== names.length || !categories.every((c) => CATEGORY_KEYS.includes(c))) {
      throw new Error('invalid response')
    }
    return { categories, model: typeof data.model === 'string' ? data.model : null }
  } catch (e) {
    console.error(e)
    throw new AiError(controller.signal.aborted ? 'timeout' : 'failed')
  } finally {
    clearTimeout(timer)
  }
}

// 送收據圖片（base64，不含 data: 前綴）辨識。
// 成功回 { ok: true, draft, model, raw }；金額無效回 { ok: false, reason: 'amount' }；
// 網路、逾時、未部署、upstream 等一律丟 AiError。
export async function extractReceipt(imageBase64, mediaType = 'image/jpeg') {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS)
  try {
    const { data, error } = await supabase.functions.invoke('ai', {
      body: { action: 'extract', image: imageBase64, mediaType },
      signal: controller.signal,
    })
    if (error) throw error
    if (!data || typeof data.draft !== 'object' || data.draft === null) throw new Error('invalid response')
    const result = normalizeExtraction(data.draft)
    if (!result.ok) return result
    return { ok: true, draft: result.draft, model: typeof data.model === 'string' ? data.model : null, raw: data.raw ?? null }
  } catch (e) {
    console.error(e)
    throw new AiError(controller.signal.aborted ? 'timeout' : 'failed')
  } finally {
    clearTimeout(timer)
  }
}
