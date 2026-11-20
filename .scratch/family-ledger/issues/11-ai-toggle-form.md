# 11 — 表單 AI 開關與 AI 分類

**Status:** ready-for-agent

**Blocked by:** 08 — 消費草稿純函式模組、09 — expenses migration（介面契約見 10，不必等它部署完成）

規格：`docs/spec.md` 使用者故事 47–49、51 與「收據辨識與 AI 分類」。

## Problem Statement

分類每次都要手動選，且資料庫已有 `category_source`，前端還沒用。

## Solution

消費表單加 AI 開關。開啟時分類按鈕停用，存檔時由 Jev 依內容選分類；紀錄與清單用藍色四角星標示 AI 分類。

## Implementation Decisions

- **AI 開關**：只在消費（新增與編輯）出現，圖示為藍色四角星（自繪 SVG，不使用任何廠商標誌）。開啟時八個分類按鈕停用並取消選取；關閉時分類預設「食物」。
- **記憶**：開關狀態存本機 localStorage，各裝置獨立；首次使用預設開啟。讀寫都要 try/catch，讀不到時回預設開啟。
- **存檔流程**（✓）：先呼叫 `decideSave`：
  - `save-manual`：照現有流程存，`source: 'manual'`、`category_source: 'manual'`。
  - `need-note`：不存檔，`window.alert` 提示「請填寫內容，或關閉 AI 改手動選分類」，確認後只關閉提示，開關維持開啟。
  - `call-ai`：呼叫 Edge Function `classify`，成功則以 `category_source: 'ai'`、`ai_model` 存檔。
- **失敗或逾時**（`classify` 任何錯誤或前端 3 秒逾時）：`window.alert` 說明「AI 選擇失敗／逾時」，確認後自動關閉開關並存為關閉、分類回預設「食物」；金額、日期、內容保留；不存檔。
- **編輯既有消費**：AI 開關預設為關閉，分類按鈕可用，顯示目前分類。成員改了分類，存檔時 `category_source` 改為 `manual`；沒改分類則保留原值。
- **API 層**：`createExpense` / `updateExpense` 可傳新欄位；新增呼叫 Edge Function 的函式，錯誤統一轉成 `decideSave` 之外的單一錯誤型別供表單判斷，使用者可讀訊息沿用既有風格。
- **標示**：記帳頁的當日清單、分類消費清單中，`category_source === 'ai'` 的列在內容旁顯示藍色四角星，有 `aria-label`「AI 判斷分類」。
- **ledger 模組**不動；金額與統計邏輯與 AI 無關。

## Testing Decisions

- Vue 元件與 API 層不寫自動化測試，以 dev server 手動驗證：開關開／關、內容空白、AI 成功、AI 失敗（可暫時讓函式回錯誤或未部署）、重新開 APP 後開關記憶、編輯後星形消失。
- `decideSave` 的規則由票 08 的測試涵蓋。

## Out of Scope

- 收據拍照、相簿與預覽（票 12）。
- 設定頁；開關只在表單內。
