# AI 相關功能由 Supabase Edge Function 代為呼叫外部服務

收據辨識（Claude 視覺模型）與消費分類（TypeSafe Jev）都需要 API 金鑰。金鑰不能放在前端：ADR-0001 的 publishable key 可以公開，是因為 RLS 保護資料；AI 金鑰沒有這層保護，任何人取得後都能耗用額度。

決定新增一個 Supabase Edge Function 作為唯一的伺服器端程式。前端把圖片或內容文字送進它，它以伺服器端金鑰呼叫外部 AI，回傳結構化結果。寫入資料庫仍由前端透過既有的 Supabase client 完成。

Edge Function 必須驗證呼叫者是成員（帶使用者 JWT，並檢查 `members` 表），否則任何人拿到 URL 都能耗用我們的 AI 額度。

## Considered Options

- **前端直接呼叫 AI API**：金鑰暴露在前端，不可接受。
- **自架後端**：違背 ADR-0001 的理由（冷啟動、維運負擔），而且 AI 呼叫只是一個函式。
- **Supabase Edge Function（採用）**：與資料庫同平台，免費方案內，可共用 Auth 與 `members` 驗證。

## Consequences

- 金鑰以 Supabase secrets 存放（`ANTHROPIC_API_KEY`、Jev 的金鑰），不進 repo、不進前端。
- 收據圖片由 Edge Function 傳給 Anthropic 視覺模型辨識。圖片不寫入資料庫或 Storage，辨識後丟棄。但圖片會經過 Anthropic 的 API，成員需知情。
- 費用：
  - Supabase 免費方案每月 500,000 次呼叫內免費。
  - Claude API 需另開 Anthropic Console 帳號並儲值，依用量計費，與 Claude 訂閱無關。兩人每月收據數十張時，粗估每月低於 US$1（未實測）。
  - Jev 約 US$0.04／百萬輸入 token，輸出免費（聚合網站報價，TypeSafe 無官方定價頁）。
- Jev 目前為早期存取，需候補名單。取得存取權前，AI 分類無法上線；收據辨識與 AI 分類是獨立的兩條路徑，可分開上線。
- 日後若做載具同步（見 spec「未來可能擴充」），排程同樣由 Edge Function 與 pg_cron 承擔。若財政部 API 要求固定 IP，Edge Function 無法滿足，屆時需重新評估。
