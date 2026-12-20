# 13 — expenses 新增代墊欄位（migration）

**Status:** ready-for-agent

**Blocked by:** 無

規格：`docs/spec.md`「資料模型」；決策見 ADR-0006。

## Implementation Decisions

- 以 Supabase MCP `apply_migration` 執行，名稱 `add_advance_columns`。
- `advanced_by uuid references public.members(id)`、`reimbursed_on date`，皆可空、無預設值。
- `check (reimbursed_on is null or advanced_by is not null)`。
- 沒有新表，不需新的 `grant`；RLS 與 trigger 不動。既有消費不回填。

## Testing Decisions

- 以 `execute_sql` 驗證欄位與 CHECK，測試資料一律在會回滾的區塊內，不留在正式資料表。
