# 10 — AI Edge Function（分類與收據辨識）

**Status:** done

**Blocked by:** 無（部署需要使用者先在 Supabase 設定 secrets，見下方）

規格：`docs/spec.md` 收據辨識與 AI 分類；決策見 ADR-0004。API 研究筆記在 scratchpad 的 `notes/ai-apis.md`。

## Problem Statement

分類與收據辨識都要外部 AI 的金鑰，不能放前端。

## Solution

一個 Supabase Edge Function `ai`，驗證呼叫者是成員後，依 `action` 代為呼叫外部 AI 並回傳結構化結果。不寫資料庫。

## Implementation Decisions

- **介面契約**（票 11、12 依此開發）：POST JSON，標頭帶使用者的 `Authorization: Bearer <JWT>`。
  - `{ "action": "classify", "text": string }` → 200 `{ "category": "food|transport|home|bills|clothing|education|entertainment|other", "model": string }`
  - `{ "action": "extract", "image": <base64 字串，不含 data: 前綴>, "mediaType": "image/jpeg|image/png|image/webp" }` → 200 `{ "draft": { "amount", "date", "purchasedAt", "merchant", "invoiceNo", "sellerTaxId", "subtotal", "tax", "paymentMethod", "items": [{ "name", "qty", "unitPrice", "amount" }] }, "model": string, "raw": object }`，所有欄位可為 `null`；`date` 為 `YYYY-MM-DD`，`purchasedAt` 為帶 +08:00 的 ISO 時間。
  - `{ "action": "classifyItems", "items": string[] }`（票 18 新增；收據品名，依收據順序）→ 200 `{ "categories": string[], "model": string }`，`categories` 與 `items` 長度、順序一致，每個值都在上述八個分類內；任何一項缺少或不在清單內，整個請求回 `upstream`。輸入上限：1–60 項，每項去頭尾空白後不得為空、長度最多 80 字（JS 字串長度），違反回 `bad_request`（整個請求拒收，用戶端須先篩掉空白品名並截斷）。函式對外部呼叫逾時 7000 ms，用戶端 8000 ms。
  - 錯誤一律 `{ "error": "<code>" }`：`unauthorized`（401 或 403）、`bad_request`（400）、`timeout`（504）、`upstream`（502）。
- 驗證：`verify_jwt` 開啟，並以呼叫者的 JWT 查 `members` 表（RLS 只讓成員讀到列）確認是成員；非成員回 `unauthorized`，不呼叫任何外部服務。
- `classify` 的分類結果必須在八個值內；AI 回傳不在清單內視為 `upstream` 錯誤，不要硬塞「其他」。
- `classify` 對外部呼叫設 2.5 秒逾時，`extract` 設 20 秒；逾時回 `timeout`。
- 金鑰以 Supabase secrets 存放，名稱依研究筆記定；不進 repo、不進前端、不寫入日誌。日誌不得包含圖片內容與收據文字。
- 圖片只在記憶體中處理，不寫入 Storage 或資料庫。
- 設定 CORS，允許 `https://tpma1205.github.io` 與 `http://localhost:5173`，並處理 `OPTIONS`。
- 原始碼放在 repo 內，與前端分開；部署用 Supabase MCP 的 `deploy_edge_function`。
- 部署前提：使用者已在 Supabase 設定 secrets。未設定時，函式回 `upstream` 且不洩漏原因細節。

## Testing Decisions

- 不寫自動化測試（見 spec）。以 `curl`／實際呼叫驗證：未帶 JWT、非成員、成員的 `classify`（至少三句不同內容）、`extract`（一張測試圖）、逾時、AI 回傳不合法分類。需要金鑰的驗證，由使用者設好 secrets 後執行；沒有金鑰時只驗證前三項（驗證與錯誤路徑）。

## Out of Scope

- 載具同步、排程、寫入資料庫、圖片儲存。
