# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 指令

```bash
npm run dev            # 開發伺服器（.claude/launch.json 已設定，可用 preview_start 啟動）
npm run build          # 產生 dist/
npm test               # 全部測試
npx vitest run -t "餘額"   # 只跑符合名稱的測試
```

測試只放在 `src/lib/` 的 `*.test.js`（`ledger.test.js`、`amountInput.test.js`），不為 Vue 元件寫測試。

## 架構

三層，界線刻意保持清楚：

1. **`src/lib/ledger.js`** — 純函式領域模組，輸入存款與消費陣列，輸出餘額、月曆每日小計、某日紀錄、區間統計。**沒有任何 Supabase 或 Vue 依賴，是主要的測試接縫**（見 `docs/spec.md` 的 Testing Decisions；同層的 `amountInput.js` 是表單數字鍵盤規則，也有測試）。算錢的邏輯一律放這裡。
2. **`src/lib/api.js`** — Supabase CRUD 薄層。`listAll()` 一次撈全部（內部 range 分頁，Supabase 單次上限 1000 列）；所有錯誤轉成同一句使用者可讀訊息。
3. **`src/composables/` 與 `src/components/`** — Vue 狀態與畫面。`useLedger` 持有全域紀錄陣列，**寫入成功後一律重新 `listAll()`**，不做樂觀更新，也沒有即時訂閱。

唯一的伺服器端程式是 Supabase Edge Function（ADR-0004）：代為呼叫 Claude 視覺模型（收據辨識）與 Jev（分類），金鑰放 Supabase secrets，不進 repo、不進前端。呼叫者必須是 `members` 內的成員。AI 開關狀態存各裝置的 localStorage，不入資料庫（ADR-0005）。

日期一律是 `'YYYY-MM-DD'` 字串，比較與分組都用字串前綴，不轉 Date、不涉時區（ADR-0003）。日期運算集中在 `src/lib/dates.js`，金額格式在 `src/lib/money.js`。`expenses.purchased_at`（收據上的消費時刻，`timestamptz`）是唯一例外，只存不參與統計與分組。

## 主題

`src/theme.js` 的 `THEME` 決定全站主題：`'default'`（原本的淺藍）或 `'christmas'`，改這一行再 push 就能切換。預設色都是 `src/styles.css` 的 CSS 變數，主題檔（`src/themes/*.css`）只覆寫變數並加裝飾；元件裡不要寫死會隨主題改變的顏色。

## 資料與權限

- 兩張紀錄表 `deposits` / `expenses`，外加 `members` 表列出兩位成員的 auth id。
- RLS policy 全部透過 `is_member()` 判斷；**存取邊界是 `members` 表，不是「有沒有登入」**。新增紀錄時 `recorded_by` 必須等於 `auth.uid()`，且有 trigger 擋住事後修改。
- 前端的 Supabase publishable key 公開是預期的；安全靠 RLS。
- Schema 變更透過 Supabase MCP 的 `apply_migration`，repo 裡沒有 migration 檔。
- `expenses` 另有收據與 AI 分類的可空欄位（`source`、`category_source`、`invoice_no` 唯一索引、`items` 等，見 ADR-0005 與 `docs/spec.md`）。收據照片不儲存。

### 兩個容易漏的步驟

- **新增消費分類**：要（a）跑 migration `alter type public.expense_category add value '<key>'`，（b）在 `src/lib/categories.js` 加圖示與顏色，（c）更新 `CONTEXT.md` 與 `docs/spec.md` 的分類清單，（d）在 Edge Function 的 `JEV_CATEGORIES`（`supabase/functions/ai/index.ts`）加上新 key 與分類說明，並重新部署該函式（沒更新的話 AI 不會選到新分類）。表單是 4 欄排列，分類數量最好維持 4 的倍數。
- **新增資料表**：migration 裡必須同時寫 `grant ... to authenticated`（本專案不給 `anon` 任何權限）。Supabase 自 2026-10-30 起不再自動授權新表，漏了會 403。

## 部署

push 到 `main` → GitHub Actions 跑測試、build、部署到 GitHub Pages（`https://tpma1205.github.io/family-ledger/`）。Vite `base` 是 `/family-ledger/`，改 repo 名要一起改。另一個排程 workflow 每 3 天呼叫 `ping()` 避免免費專案被暫停。

## 文件

- `CONTEXT.md` — 術語表。寫程式與 UI 文案都用這裡的詞（例如用「消費」不用「支出」）。
- `docs/spec.md` — 完整規格與範圍外清單。
- `docs/adr/` — 六個架構決策：為何不自架後端、為何存款與消費分表、為何日期只到日、為何 AI 呼叫走 Edge Function（0001 的例外）、為何新增 `source` 與 `category_source` 並不存收據照片、為何代墊記在消費上而餘額不變。
- `.scratch/family-ledger/issues/` — 開發用的票，01–05、07–16 已完成。
