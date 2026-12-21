# 19 — 收據存檔改依主要購買物分類

**Status:** ready-for-agent

**Blocked by:** 17、18

規格：`docs/spec.md`「收據辨識與 AI 分類」的收據分類。

## Implementation Decisions

- `src/lib/api.js` 新增 `classifyItems(names)`，用戶端逾時 8000 ms；錯誤一律轉為既有的 `AiError`。更新逾時常數旁的對照註解。
- `RecordSheet.vue` 存檔時：收據且有品項且 AI 開啟 → 呼叫 `classifyItems`，再用 `mainPurchaseCategory` 選出分類，寫入 `category_source = ai` 與 `ai_model`；其他情況照舊。
- 有品項時不要求內容欄位有文字（`decideSave` 的「請填寫內容」只適用於依內容分類的情況）；這條規則放進純函式並補測試。
- 失敗或逾時的處理、提醒、代墊欄位與重複發票規則全部不變。

## Testing Decisions

- 純函式的新規則用 Vitest 測；元件不測。`npm test` 與 `npm run build` 必須通過。
