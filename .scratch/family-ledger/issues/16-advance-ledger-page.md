# 16 — 待拿回提示、清單與標籤

**Status:** ready-for-agent

**Blocked by:** 13、14

規格：`docs/spec.md`「代墊（見 ADR-0006）」的記帳頁、待拿回清單、標籤。

## Implementation Decisions

- `LedgerPage.vue` 的餘額區下方加提示；新增 `AdvanceSheet.vue`，外觀與互動沿用 `CategoryExpenseSheet.vue`。
- 組標題：自己顯示「我」，對方顯示 `display_name`。每列顯示日期、內容（未填則灰字顯示分類名稱）、金額與勾選框，整列可點。
- 沒有勾選或寫入中時按鈕停用；寫入沿用 `LedgerPage` 的 `guarded`。寫入失敗時保留勾選；重撈後已不在清單的紀錄不得仍計入合計。全部拿回後關閉 sheet。
- 拿回日期用 `useToday` 的今天。
- `RecordList.vue` 加「代墊」標籤，未拿回醒目、已拿回灰色；已拿回的標籤要有可讀的 `aria-label`。

## Testing Decisions

- 不寫元件測試；`npm test` 與 `npm run build` 必須通過。
