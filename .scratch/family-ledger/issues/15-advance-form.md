# 15 — 表單的付款選項

**Status:** ready-for-agent

**Blocked by:** 13、14

規格：`docs/spec.md`「代墊（見 ADR-0006）」的付款選項、拿回、改付款選項、提醒。

## Implementation Decisions

- 主要改 `RecordSheet.vue`；成員清單與自己的 id 由 `LedgerPage.vue` 以 props 傳入，不在表單內讀全域狀態。自己的 id 來自 `useAuth` 的 session。
- 付款選項用三格分段按鈕，樣式沿用表單上方「消費｜存款」的切換，`role="radiogroup"`。
- 編輯已拿回的代墊時，付款列下方顯示「已拿回」與「改回未拿回」按鈕，按 ✓ 才寫入。
- 提醒在存檔流程最前面（呼叫 AI 分類之前）；刪除已拿回的代墊時，把提醒併入既有的刪除確認，只跳一次視窗。
- 規則一律呼叫票 14 的純函式。

## Testing Decisions

- 不寫元件測試；`npm test` 與 `npm run build` 必須通過。
