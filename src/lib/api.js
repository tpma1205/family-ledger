// 薄薄一層 Supabase CRUD。記錄者由資料庫預設 auth.uid() 填入，前端不送。
import { supabase } from './supabase.js'

const FRIENDLY = '無法連線，請稍後再試'
const PAGE = 1000 // Supabase 單次回應上限，超過要分頁

function unwrap({ data, error }) {
  if (error) {
    console.error(error)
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
  const [deposits, expenses] = await Promise.all([fetchAll('deposits'), fetchAll('expenses')])
  return { deposits, expenses }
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

// ---- AI（Edge Function `ai`，契約見 .scratch/family-ledger/issues/10） ----
export const AI_TIMEOUT_MS = 3000
const CATEGORY_KEYS = ['food', 'transport', 'home', 'bills', 'clothing', 'education', 'entertainment', 'other']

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
