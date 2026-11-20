# 09 — expenses 新增紀錄方式與收據欄位（migration）

**Status:** ready-for-agent

**Blocked by:** 無

規格：`docs/spec.md` 資料模型；決策見 ADR-0005。

## Problem Statement

資料庫沒有地方記錄「這筆怎麼來的」、「分類是誰決定的」，也沒有收據欄位。

## Solution

用 Supabase MCP 的 `apply_migration` 為 `expenses` 加欄位。只加不改，既有資料與既有前端不受影響。

## Implementation Decisions

- 實際欄位：內容欄位叫 `note`；`category` 是 enum；目前沒有新表，所以不需要新的 `grant`。
- 新 enum：
  - `entry_method`：`manual`、`receipt`、`carrier`（`carrier` 保留給未來擴充，目前不使用）。
  - `category_source_kind`：`ai`、`manual`（型別名稱加 `_kind`，避免與欄位 `category_source` 同名混淆）。
- 新欄位（`expenses`）：
  - `source entry_method not null default 'manual'`
  - `category_source category_source_kind not null default 'manual'`
  - `ai_model text`
  - `purchased_at timestamptz`
  - `merchant text`
  - `invoice_no text`
  - `seller_tax_id text`
  - `subtotal integer`、`tax integer`，各加 `check (>= 0)`
  - `payment_method text`
  - `items jsonb`，`check (jsonb_typeof(items) = 'array')`
  - `raw_extract jsonb`
- `source` 與 `category_source` 設 `not null default 'manual'`，既有資料與舊版前端新增時自動為 `manual`；其餘欄位都可空。
- `invoice_no` 建立唯一索引，只涵蓋非空值（`where invoice_no is not null`）。
- 不動 RLS 與 `recorded_by` 的 trigger。遷移後驗證：以成員身分新增、修改仍成功；`recorded_by` 的事後修改仍被擋。
- migration 名稱：`add_receipt_and_ai_columns`。
- 回滾方式寫在 PR 說明（`drop column`、`drop type`），repo 內不放 migration 檔（專案慣例）。

## Testing Decisions

- 不寫自動化測試。以 `execute_sql` 驗證：欄位與型別、預設值、唯一索引（重複 `invoice_no` 被拒絕、兩筆 `null` 可共存）、`check` 約束。驗證用的測試資料要在驗證後刪除，不留在正式資料表。

## Out of Scope

- 前端變更、回填 `purchased_at` 以外的歷史資料。
