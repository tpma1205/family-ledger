// Edge Function `ai`：驗證呼叫者是成員後，代為呼叫外部 AI。契約見 .scratch/family-ledger/issues/10。
// 不寫資料庫、不存圖片、日誌不含圖片或收據文字。
// Secrets：TYPESAFE_API_KEY（Jev）、ANTHROPIC_API_KEY（收據辨識）。
import { createClient } from '@supabase/supabase-js'

const ALLOWED_ORIGINS = ['https://tpma1205.github.io', 'http://localhost:5173']
const JEV_URL = 'https://api.typesafe.ai/v1/systemone'
const JEV_MODEL = 'jev-latest'
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
const ANTHROPIC_MODEL = 'claude-haiku-5-5'
const ANTHROPIC_VERSION = '2026-10-21'
// 以下三個逾時都必須小於用戶端的逾時（src/lib/api.js），這樣函式能先回 timeout；改一邊要一起改：
//   classify      2500 ms < AI_TIMEOUT_MS 3000
//   classifyItems 7000 ms < CLASSIFY_ITEMS_TIMEOUT_MS 8000
//   extract      20000 ms < EXTRACT_TIMEOUT_MS 25000
const CLASSIFY_TIMEOUT_MS = 2500
const CLASSIFY_ITEMS_TIMEOUT_MS = 7000
// 用戶端在 src/lib/expenseDraft.js 的 MAX_AI_ITEMS／MAX_AI_ITEM_CHARS 先處理（超過項數改依內容、品名截斷），改一邊要一起改
const MAX_ITEMS = 60
const MAX_ITEM_CHARS = 80
const EXTRACT_TIMEOUT_MS = 20000
const MAX_TEXT_CHARS = 500
const MAX_IMAGE_CHARS = 10_000_000 // Anthropic 單張上限 10 MB（base64 後）
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// 與 src/lib/categories.js 的 key 一致
const JEV_CATEGORIES: Record<string, string> = {
  food: '食物：餐廳、外食、飲料、食材、零食、超市買菜',
  transport: '交通：捷運、公車、計程車、加油、停車、車票、機票',
  home: '居家：家具、家電、日用品、房租、修繕、清潔用品',
  bills: '帳單：水電瓦斯、電話網路、保險、稅費、各類繳費',
  clothing: '衣物：衣服、鞋子、包包、配件、洗衣',
  education: '教育：學費、課程、書籍、文具、補習',
  entertainment: '娛樂：電影、遊戲、旅遊、訂閱服務、運動、聚會',
  other: '其他：不屬於以上任何一類',
}

const nullable = (type: string) => ({ type: [type, 'null'] })
const RECEIPT_TOOL = {
  name: 'record_receipt',
  description: '記錄從收據或發票圖片讀到的欄位。讀不到的欄位填 null，不要猜。',
  input_schema: {
    type: 'object',
    properties: {
      amount: { ...nullable('integer'), description: '總金額，整數元' },
      date: { ...nullable('string'), description: '消費日期 YYYY-MM-DD（西元年）' },
      purchasedAt: { ...nullable('string'), description: '消費時間 ISO 8601，時區 +08:00；沒有時間則 null' },
      merchant: { ...nullable('string'), description: '店名' },
      invoiceNo: { ...nullable('string'), description: '發票號碼：2 碼英文字軌 + 8 碼數字，例如 AB12345678' },
      sellerTaxId: { ...nullable('string'), description: '賣方統一編號，8 碼數字' },
      subtotal: { ...nullable('integer'), description: '銷售額，整數元' },
      tax: { ...nullable('integer'), description: '稅額，整數元' },
      paymentMethod: { ...nullable('string'), description: '付款方式，例如現金、信用卡、行動支付' },
      items: {
        type: 'array',
        description: '品項明細',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            qty: nullable('number'),
            unitPrice: nullable('number'),
            amount: nullable('number'),
          },
          required: ['name', 'qty', 'unitPrice', 'amount'],
        },
      },
    },
    required: ['amount', 'date', 'purchasedAt', 'merchant', 'invoiceNo', 'sellerTaxId', 'subtotal', 'tax', 'paymentMethod', 'items'],
  },
}

class AiError extends Error {
  constructor(public code: string, public status: number) {
    super(code)
  }
}
const unauthorized = () => new AiError('unauthorized', 401)
const badRequest = () => new AiError('bad_request', 400)
const upstream = () => new AiError('upstream', 502)

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function firstPublishableKey(): string | undefined {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}')
    return Object.values(keys).find((v) => typeof v === 'string') as string | undefined
  } catch {
    return undefined
  }
}

// 以呼叫者的 JWT 查 members：唯一的 RLS policy 是 SELECT + is_member()，
// 只有成員讀得到列；JWT 無效或非成員都是 0 列（或錯誤），一律視為未授權
async function requireMember(req: Request) {
  const auth = req.headers.get('Authorization')
  if (!auth) throw unauthorized()
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_ANON_KEY') ?? firstPublishableKey()
  if (!url || !key) throw upstream()
  const supabase = createClient(url, key, { global: { headers: { Authorization: auth } } })
  const { data, error } = await supabase.from('members').select('id').limit(1)
  if (error) {
    // 無效 JWT 由 PostgREST 回 PGRST30x；其餘（網路、5xx）才是上游問題
    if (/^PGRST30[1-3]$/.test(error.code ?? '') || /jwt/i.test(error.message ?? '')) throw unauthorized()
    throw upstream()
  }
  if (!data || data.length === 0) throw unauthorized()
}

// fetch 加逾時；逾時丟 timeout，其餘網路錯誤與非 2xx 都丟 upstream（不洩漏細節）
async function callJson(url: string, init: RequestInit, timeoutMs: number): Promise<any> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal })
    if (!res.ok) {
      console.error('upstream status', res.status)
      throw upstream()
    }
    return await res.json()
  } catch (e) {
    if (e instanceof AiError) throw e
    if (e instanceof DOMException && e.name === 'AbortError') throw new AiError('timeout', 504)
    throw upstream()
  } finally {
    clearTimeout(timer)
  }
}

async function classify(text: string) {
  const key = Deno.env.get('TYPESAFE_API_KEY')
  if (!key) throw upstream()
  const body = {
    model: JEV_MODEL,
    state: text,
    questions: {
      cat: {
        type: 'choice',
        instructions: '這是一筆家庭記帳的消費內容，請選出最適合的消費分類。',
        criteria: JEV_CATEGORIES,
      },
    },
  }
  const res = await callJson(
    JEV_URL,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    CLASSIFY_TIMEOUT_MS,
  )
  const category = res?.answers?.cat?.choice
  if (typeof category !== 'string' || !(category in JEV_CATEGORIES)) throw upstream()
  return { category, model: typeof res.model === 'string' ? res.model : JEV_MODEL }
}

// 一次 Jev 呼叫判斷所有品項。依公開文件（https://docs.rs/typesafe-jev、
// https://docs.aimlapi.com/api-references/decision-models/typesafe/jev.md、
// https://openrouter.ai/docs/api/api-reference/systemone/submit-a-system-one-request）：
// 一個請求只有一個 state，questions 內的每一題都對同一個 state 平行作答、各自依 key 回傳；
// 文件沒寫題數上限（只有 context 上限），也沒說明 state 為陣列時會逐項分開判斷。
// 所以把全部品項編號放進 state，每個品項各出一題 choice，題目指明只看第幾項。
async function classifyItems(items: string[]) {
  const key = Deno.env.get('TYPESAFE_API_KEY')
  if (!key) throw upstream()
  const state = items.map((name, i) => `${i + 1}. ${name}`).join('\n')
  const questions: Record<string, unknown> = {}
  items.forEach((name, i) => {
    questions[`i${i}`] = {
      type: 'choice',
      instructions: `以上是一張收據的品項清單（品名可能是縮寫）。只看第 ${i + 1} 項「${name}」，選出這個品項最適合的家庭記帳消費分類。`,
      criteria: JEV_CATEGORIES,
    }
  })
  const res = await callJson(
    JEV_URL,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: JEV_MODEL, state, questions }),
    },
    CLASSIFY_ITEMS_TIMEOUT_MS,
  )
  // 任何一項缺少或不在清單內，整個請求視為 upstream
  const categories = items.map((_, i) => {
    const c = res?.answers?.[`i${i}`]?.choice
    if (typeof c !== 'string' || !(c in JEV_CATEGORIES)) throw upstream()
    return c
  })
  return { categories, model: typeof res.model === 'string' ? res.model : JEV_MODEL }
}

const toInt = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
const toNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const toStr = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)

// 模型可能給出格式不對的值，不合規格就當作讀不到
function toDate(v: unknown) {
  const s = toStr(v)
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  // 2026-02-30 這類不存在的日期：Date.UTC 會進位，換回年月日後就不等於輸入
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? s : null
}
function toPurchasedAt(v: unknown) {
  const s = toStr(v)
  return s && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?\+08:00$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null
}

function normalizeDraft(raw: any) {
  const items = Array.isArray(raw?.items) ? raw.items : []
  return {
    amount: toInt(raw?.amount),
    date: toDate(raw?.date),
    purchasedAt: toPurchasedAt(raw?.purchasedAt),
    merchant: toStr(raw?.merchant),
    invoiceNo: toStr(raw?.invoiceNo),
    sellerTaxId: toStr(raw?.sellerTaxId),
    subtotal: toInt(raw?.subtotal),
    tax: toInt(raw?.tax),
    paymentMethod: toStr(raw?.paymentMethod),
    items: items
      .filter((i: any) => toStr(i?.name))
      .map((i: any) => ({ name: toStr(i.name), qty: toNum(i.qty), unitPrice: toNum(i.unitPrice), amount: toNum(i.amount) })),
  }
}

async function extract(image: string, mediaType: string) {
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) throw upstream()
  const body = {
    model: ANTHROPIC_MODEL,
    max_tokens: 2048,
    tools: [RECEIPT_TOOL],
    tool_choice: { type: 'tool', name: RECEIPT_TOOL.name },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
          { type: 'text', text: '這是台灣的收據或電子發票。請讀出欄位並呼叫 record_receipt。看不清楚或沒有的欄位填 null，不要猜測。' },
        ],
      },
    ],
  }
  const res = await callJson(
    ANTHROPIC_URL,
    {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': ANTHROPIC_VERSION, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    },
    EXTRACT_TIMEOUT_MS,
  )
  const block = Array.isArray(res?.content) ? res.content.find((b: any) => b?.type === 'tool_use') : null
  if (!block || typeof block.input !== 'object' || block.input === null) throw upstream()
  return { draft: normalizeDraft(block.input), model: typeof res.model === 'string' ? res.model : ANTHROPIC_MODEL, raw: block.input }
}

async function handle(req: Request) {
  await requireMember(req)
  let body: any
  try {
    body = await req.json()
  } catch {
    throw badRequest()
  }
  if (body?.action === 'classify') {
    if (typeof body.text !== 'string' || body.text.trim() === '' || body.text.length > MAX_TEXT_CHARS) throw badRequest()
    return await classify(body.text.trim())
  }
  if (body?.action === 'classifyItems') {
    const { items } = body
    if (!Array.isArray(items) || items.length === 0 || items.length > MAX_ITEMS) throw badRequest()
    if (!items.every((n: unknown) => typeof n === 'string' && n.trim() !== '' && n.length <= MAX_ITEM_CHARS)) throw badRequest()
    return await classifyItems(items.map((n: string) => n.trim()))
  }
  if (body?.action === 'extract') {
    const { image, mediaType } = body
    if (typeof image !== 'string' || image === '' || image.length > MAX_IMAGE_CHARS || image.startsWith('data:')) throw badRequest()
    if (!MEDIA_TYPES.includes(mediaType)) throw badRequest()
    return await extract(image, mediaType)
  }
  throw badRequest()
}

Deno.serve(async (req) => {
  const headers = { ...corsHeaders(req), 'Content-Type': 'application/json' }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'bad_request' }), { status: 400, headers })
  try {
    return new Response(JSON.stringify(await handle(req)), { status: 200, headers })
  } catch (e) {
    const err = e instanceof AiError ? e : upstream()
    return new Response(JSON.stringify({ error: err.code }), { status: err.status, headers })
  }
})
