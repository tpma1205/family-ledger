# 18 — Edge Function 一次判斷多個品項

**Status:** ready-for-agent

**Blocked by:** 無

規格：`docs/spec.md`「收據辨識與 AI 分類」；契約沿用票 10。

## Implementation Decisions

- `supabase/functions/ai/index.ts` 新增 action `classifyItems`：輸入 `{ items: string[] }`（品項名稱，依收據順序），回傳 `{ categories: string[], model }`，長度與順序和輸入一致，每個值都在八個分類內。
- 盡量以一次 Jev 呼叫完成；做法依 Jev 實際支援的格式決定。有任何一項不在清單內或長度不符，整個請求視為 `upstream`。
- 上限：最多 60 項，每項名稱最多 80 字，超過回 `bad_request`。外部呼叫逾時 7000 ms（用戶端為 8000 ms，見票 19）。
- 既有 `classify` 與 `extract` 行為不變；成員驗證、CORS、日誌不含收據文字等規則照舊。
- 由主代理部署（Supabase MCP `deploy_edge_function`），不在本票部署。

## Testing Decisions

- 不寫自動化測試。部署後以真實帳號身分以外的方式無法呼叫（需成員 JWT），因此由主代理部署並實測：好事多、寶雅常見的縮寫品名各數項，並確認既有 `classify` 仍正常。
