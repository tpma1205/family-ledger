# 14 — 代墊的純函式與資料層

**Status:** ready-for-agent

**Blocked by:** 無（欄位契約見 13）

規格：`docs/spec.md`「代墊（見 ADR-0006）」。這張票提供 15、16 共用的介面，不動任何元件。

## Implementation Decisions

- `src/lib/ledger.js`：
  - `pendingAdvances(expenses)` → `{ count, total, groups: [{ memberId, total, records }] }`，只含未拿回的代墊；組內依 `date`、再依 `created_at` 排序；組的順序固定，不受輸入順序影響。
  - `expectedCash(deposits, expenses)` → 整數。
- `src/lib/expenseDraft.js`：
  - `advanceFields({ advancedBy, reimbursed, record })` → `{ advanced_by, reimbursed_on }`。`record` 是編輯前的消費（新增時為空）。代墊人沒變且 `reimbursed` 為真時保留原拿回日期，其餘情況 `reimbursed_on` 為 `null`。
  - `needsReimbursedWarning(record, { amount, advancedBy })` → 布林，規則見 spec「提醒」。
  - `toExpensePayload` 能帶上 `advanced_by`（手動與收據皆可）；未提供時為 `null`。
- `src/lib/api.js`：`listAll()` 一併回傳 `members`（`id`、`display_name`）；新增 `markReimbursed(ids, date)`，以單一 update 寫入，且只更新尚未拿回的代墊。
- `src/composables/useLedger.js`：提供 `members`、`pending`（pendingAdvances 的結果）、`walletCash`、`markReimbursed(ids, date)`；`reset` 要清掉 `members`。寫入後照慣例重撈。

## Testing Decisions

- 純函式用 Vitest 測：沒有代墊、全部已拿回、兩人都有、輸入亂序、餘額為負；改付款選項與改回未拿回的各種組合；提醒的每個條件。
- 加一個測試確認代墊與否不影響 `balance` 與 `periodStats`。
