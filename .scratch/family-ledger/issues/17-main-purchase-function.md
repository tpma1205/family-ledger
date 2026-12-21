# 17 — 主要購買物的純函式

**Status:** ready-for-agent

**Blocked by:** 無

規格：`docs/spec.md`「收據辨識與 AI 分類」的收據分類；術語「主要購買物」見 `CONTEXT.md`。

## Implementation Decisions

- 在 `src/lib/expenseDraft.js` 新增 `mainPurchaseCategory(items)`。`items` 為 `[{ category, amount }]`，順序即收據上的順序；`amount` 可能為 `null` 或負數。回傳分類 key；`items` 為空時回 `null`。
- 規則全部依 spec：正金額加總取最大；平手取最先出現；全部沒有正金額時改比品項數量（同樣平手取最先出現）。
- 不呼叫 AI、不碰 Vue 或 Supabase。

## Testing Decisions

- Vitest，與 `expenseDraft.test.js` 同風格：單一分類、混合、平手、折扣負數、部分無金額、全部無金額、空陣列。
