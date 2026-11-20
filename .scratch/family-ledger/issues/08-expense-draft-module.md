# 08 — 消費草稿純函式模組

**Status:** ready-for-agent

**Blocked by:** 無

規格：`docs/spec.md`「收據與 AI 分類」（使用者故事 44–51）與「收據辨識與 AI 分類」。術語依 `CONTEXT.md`。

## Problem Statement

AI 開關、內容空白、重複發票、辨識結果整理這些規則散落在表單與 API 之間就無法測試，錯了會直接影響餘額。

## Solution

新增一個沒有 Vue、沒有 Supabase 依賴的純函式模組，作為這個功能唯一的新測試接縫。所有規則放這裡，表單只負責呼叫。

## Implementation Decisions

- **`decideSave({ aiOn, note })`** → `{ action }`，三種值：
  - AI 關閉 → `save-manual`
  - AI 開啟且內容（去頭尾空白後）為空 → `need-note`
  - AI 開啟且內容有文字 → `call-ai`
- **`normalizeExtraction(raw)`** → `{ ok: true, draft }` 或 `{ ok: false, reason }`。`raw` 是 Edge Function 回傳的 `draft`（形狀見票 10）。規則：
  - `amount` 必須是正整數，否則 `ok: false, reason: 'amount'`；其餘欄位都可空，不合格的一律變 `null`，不讓整張收據失敗。
  - `date` 必須是有效的 `YYYY-MM-DD`；`purchasedAt` 必須是有效的 ISO 時間。
  - `invoiceNo`：去掉空白與連字號、轉大寫，必須符合兩個英文字母加 8 碼數字。
  - `sellerTaxId`：必須是 8 位數字。
  - `subtotal`、`tax`：非負整數。
  - `items`：每項需有 `name`；`qty` 預設 1；`unitPrice`、`amount` 為非負整數否則該項的該欄位為 `null`；全部不合格的項目丟棄。
  - 字串欄位去頭尾空白，空字串視為 `null`。
- **`findDuplicateInvoice(expenses, invoiceNo)`** → 符合的消費或 `null`。比對前先用與上面相同的規則正規化；`invoiceNo` 為空時一律回 `null`。
- **`toExpensePayload(draft, { category, categorySource, aiModel, date, source, note })`** → 可直接傳給 `createExpense` 的欄位物件，欄位名稱用資料庫的 snake_case（`purchased_at`、`invoice_no`、`seller_tax_id`、`payment_method`、`items`、`raw_extract` 等）。內容欄位在資料庫叫 `note`。`draft` 為 `null` 時只輸出手動消費的欄位（含 `source: 'manual'`）。

## Testing Decisions

- 只驗證外部行為：給輸入，斷言輸出。不測內部 helper。
- 測試放在新的 `*.test.js`，與 `ledger.test.js` 同層同風格，用 Vitest。
- 案例：
  - `decideSave` 三種結果，含內容只有空白或換行。
  - `normalizeExtraction`：完整合法輸入；金額為 0、負數、小數、字串；發票號碼含連字號與小寫；統編不足 8 碼；日期不存在（例如 2026-02-30）；品項部分不合格；全部欄位空只有金額。
  - `findDuplicateInvoice`：有重複、無重複、大小寫與連字號不同但同號、空號碼、`expenses` 內有 `null` 號碼。
  - `toExpensePayload`：收據來源與手動來源各一組，確認欄位名稱與 `categorySource`。

## Out of Scope

- 呼叫 Edge Function、讀寫資料庫、任何畫面。
