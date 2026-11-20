# 家庭記帳 — 規格 (v1)

狀態：`ready-for-agent`（本 repo 尚未設定 issue tracker，spec 暫存於此）
術語依 [CONTEXT.md](../CONTEXT.md)；架構決策見 [docs/adr](./adr)。

## Problem Statement

我和老婆採 AA 制，把錢放進一個共同錢包，共同開銷從裡面扣。目前沒有一個兩人都能隨時看到「錢包還剩多少、錢花去哪」的地方；市面記帳 app 不是要付費、就是資料公開部署後不安全，或功能太多用不到。

## Solution

一個只有我們兩個人能登入的網頁 app，加到手機主畫面後像原生 app 一樣開啟。記帳頁以月曆為主，一眼看到哪天花了多少、錢包餘額多少，點一天就能補記或修改；分析頁依日 / 月 / 年顯示消費分布（甜甜圈圖 + 分類明細）與趨勢柱狀圖。兩人記的帳即時共享，登入一次後不再重複輸入密碼。

## User Stories

### 登入與隱私

1. As a 成員, I want 用 email + 密碼登入, so that 只有我們兩個人看得到家裡的開支。
2. As a 成員, I want 登入一次後手機記住我, so that 之後每次打開都不用再輸入密碼。
3. As a 成員, I want 陌生人即使拿到網址也無法註冊或看到資料, so that 部署在公開平台也安心。
4. As a 成員, I want 可以登出（先確認一次）, so that 換手機或借人用時能切換帳號。
5. As a 成員, I want 系統自動知道是我在記帳而不用每次選人, so that 記帳只需要打金額和選分類。

### 存款

6. As a 成員, I want 輸入一筆存入共同錢包的金額, so that 錢包餘額增加。
7. As a 成員, I want 存款日期預設為日曆上選中的那天（開啟時是今天）, so that 日常存款不用改日期、補記時也順手。
8. As a 成員, I want 修改或刪除過去的存款, so that 記錯時能更正。

### 消費

9. As a 成員, I want 輸入一筆消費的金額與分類, so that 錢包餘額減少並納入統計。
10. As a 成員, I want 消費的內容欄位是選填, so that 買早餐這種小事不用打字。
11. As a 成員, I want 消費日期預設為日曆上選中的那天, so that 補記昨天的帳時不用再改日期。
12. As a 成員, I want 從八個固定分類（食物、交通、居家、帳單、衣物、教育、娛樂、其他）中點一個圖示選擇, so that 分類快速一致。
13. As a 成員, I want 修改或刪除過去的消費, so that 記錯或退款時能直接改原紀錄。
14. As a 成員, I want 表單打開時直接顯示 App 內建的數字鍵盤，金額、分類、內容一眼可見, so that 記一筆消費三步完成。
15. As a 成員, I want 金額只能輸入正整數, so that 不會出現小數或負數的錯帳。

### 餘額與記帳頁

16. As a 成員, I want 記帳頁頂端永遠顯示目前錢包餘額, so that 隨時知道還能花多少。
17. As a 成員, I want 記帳頁是月曆，每格顯示當天消費小計（紅）與存款（綠）, so that 一眼看出哪幾天有花錢、哪天花最多。
18. As a 成員, I want 點某一天後在月曆下方列出那天的所有紀錄, so that 能確認某筆帳有沒有記。
19. As a 成員, I want 左右切換月份, so that 能回顧過去的月份。
20. As a 成員, I want 一個「回到本日」按鈕, so that 翻到很遠的月份後能一鍵回到今天。
21. As a 成員, I want 點清單上的某筆紀錄就打開編輯表單, so that 修改不用另外找入口。
22. As a 成員, I want 刪除紀錄前先確認一次, so that 不會誤刪。
23. As a 成員, I want 老婆記的帳在我手機上重新整理後就看得到, so that 我們看到的是同一份帳。

### 分析頁

24. As a 成員, I want 在記帳頁與分析頁之間切換，預設是記帳頁, so that 打開就能記帳，想看統計再切過去。
25. As a 成員, I want 切換統計區間的粒度（日 / 月 / 年）並前後翻頁, so that 看任意一天、一個月或一年的消費。
26. As a 成員, I want 一個甜甜圈圖，中心顯示區間總消費，圓外標各分類百分比與圖示, so that 一眼知道這段期間花了多少、主要花在哪。
27. As a 成員, I want 甜甜圈圖下方有分類明細列表（圖示、名稱、筆數、百分比、金額），金額由大到小, so that 小佔比的分類也看得清楚數字。
28. As a 成員, I want 月區間顯示每日消費柱狀圖、年區間顯示每月消費柱狀圖, so that 看出消費趨勢與爆量的日子。
29. As a 成員, I want 日區間不顯示趨勢圖, so that 畫面不出現無意義的單根柱子。
30. As a 成員, I want 區間內沒有消費時顯示明確的空狀態, so that 不會誤以為圖表壞了。
31. As a 成員, I want 點分類明細的某一列，打開該分類在目前統計區間的分類消費清單, so that 知道這個分類的錢具體花在哪些東西上。
32. As a 成員, I want 分類明細每一列尾端有灰色「›」並有按壓回饋, so that 一看就知道可以點進去。
33. As a 成員, I want 分類消費清單依日期由早到晚、同日依記錄先後逐筆列出日期、內容與金額, so that 像流水帳一樣從頭讀到尾。
34. As a 成員, I want 清單標題顯示分類圖示、名稱，以及「區間 · 筆數 · 金額」, so that 確認自己看的是哪個分類、哪段期間，且數字與分類明細一致。
35. As a 成員, I want 日區間的清單不重複顯示日期、沒填內容的消費以灰字顯示分類名稱, so that 畫面不出現冗餘資訊，也看得出哪筆沒寫內容。
36. As a 成員, I want 清單開著時資料重撈或跨日後清單跟著更新，變成 0 筆時顯示空狀態, so that 不會看到已被刪除的消費。

### 裝置與外觀

37. As a 成員, I want 在手機上操作順手（單手、底部按鈕、大點擊區）, so that 隨手就能記。
38. As a 成員, I want 在電腦瀏覽器打開也排版正常, so that 月底在電腦上核對方便。
39. As a 成員, I want 把網頁加到手機主畫面後全螢幕開啟、有自己的 icon, so that 用起來像原生 app。
40. As a 成員, I want 清晰明亮的介面：淺藍頂欄、白色卡片、每個分類有鮮豔的專屬顏色, so that 看起來親切、圖表容易辨識。
41. As a 成員, I want 沒有網路時看到「無法連線」的提示而不是靜默失敗, so that 知道這筆帳沒存進去。

### 維運

42. As a 成員, I want 資料庫不會因為我們幾天沒記帳就被暫停, so that 出國回來打開 app 還能用。
43. As a 成員, I want 推送程式碼後自動部署, so that 不用手動上傳。

### 收據與 AI 分類

44. As a 成員, I want 用拍照或相簿上傳收據與發票, so that 不用手動打每一項金額。
45. As a 成員, I want 辨識結果先顯示可編輯的預覽才存檔, so that 辨識錯誤時能在存檔前更正。
46. As a 成員, I want 收據的店名、消費時間、發票號碼與品項被記錄下來, so that 日後能查詢或擴充，即使 APP 目前不顯示全部。
47. As a 成員, I want 開啟 AI 分類時由 Jev 依內容自動選分類, so that 不用每次選。
48. As a 成員, I want 隨時關閉 AI 分類改為手動選, so that AI 判斷不準時能自己控制。
49. As a 成員, I want AI 判斷的紀錄有藍色星形標示，改分類後標示消失, so that 一眼知道哪些是 AI 判斷的。
50. As a 成員, I want 同一張發票不會被重複記帳, so that 不會錯算餘額。
51. As a 成員, I want AI 失敗或逾時時看到說明並自動回到手動輸入, so that 不會卡住無法記帳。

## Implementation Decisions

### 架構（見 ADR-0001）

- 前端：Vue 3 + Vite 單頁應用，不用 TypeScript，趨勢柱狀圖用 Chart.js，日期運算用 date-fns。
- 部署：GitHub Pages，repo `tpma1205/family-ledger`，GitHub Actions 在 push 到 `main` 時 build 並發布。Vite `base` 設為 `/family-ledger/`。
- 資料與登入：Supabase 專案 `family-ledger`（ref `serggavvusovsjufdrhb`，區域 ap-northeast-1）。前端直接用 Supabase JS client。除此之外不寫任何伺服器程式；唯一例外是 Supabase Edge Function，用來保管外部 AI 服務金鑰並代為呼叫（見 ADR-0004）。
- Keepalive：GitHub Actions 排程每 3 天對 Supabase 執行一次輕量查詢，避免免費專案 7 天無活動被暫停。
- PWA：manifest + icon（512 / 192）+ iOS `apple-touch-icon`，`display: standalone`。不做 service worker 離線快取。
- 環境變數：Supabase URL 與 publishable key 以 `VITE_*` 注入，本機用 `.env.local`（不進 git），CI 用 repository secrets。

### 登入

- Supabase Auth，email + 密碼。兩個成員帳號由建置時手動建立（email 不寫在 repo，repo 是公開的），初始密碼由成員自行保管與更改，不寫入任何檔案。後台建議關閉「Enable Sign Ups」，但真正的存取邊界是 RLS + `members` 表。
- Session 持久化採 Supabase client 預設（localStorage + refresh token 自動更新），達成「記住我」。
- 未登入時整個 app 只顯示登入頁；登入後進入記帳頁。提供登出。
- 記錄者 = `auth.uid()`，由資料庫預設值填入，前端不選、不顯示。

### 資料模型（見 ADR-0002、ADR-0003）

兩張表，欄位語意如下（不含索引與型別細節）：

- **deposits**：id、金額（正整數，資料庫 CHECK > 0）、日期（`date`）、記錄者（預設 `auth.uid()`）、`created_at`。
- **expenses**：id、金額（正整數，CHECK > 0）、日期（`date`）、分類（限定八值的 enum）、內容（可空文字）、記錄者、`created_at`，另加以下可空欄位（見 ADR-0005）：
  - `source`：紀錄方式，enum `manual` / `receipt`。既有資料回填為 `manual`。`carrier` 保留給未來擴充（見「未來可能擴充」）。APP 目前不顯示。
  - `category_source`：分類來源，enum `ai` / `manual`。既有資料回填為 `manual`。AI 判斷後若成員改分類，改為 `manual`。
  - `ai_model`：文字，AI 判斷所用的模型名稱（例如 Jev 版本）。
  - `purchased_at`：`timestamptz`，收據上的消費時刻，存 +08 時區。與 `date` 分開：`date` 仍是記帳歸屬的那一天（見 ADR-0003 補充）。APP 目前不顯示。
  - `merchant`：店名。
  - `invoice_no`：發票號碼（字軌 + 8 碼）。有值時建立唯一索引，用於阻擋重複發票。
  - `seller_tax_id`：賣方統編。
  - `subtotal`、`tax`：銷售額、稅額（整數元）。
  - `payment_method`：付款方式（文字）。
  - `items`：`jsonb` 陣列，每項含 `name`、`qty`、`unit_price`、`amount`。APP 目前只在收據詳情唯讀顯示。
  - `raw_extract`：`jsonb`，AI 回傳的原始結構，供日後重新解析。
  - 收據與發票照片不儲存於資料庫或 Storage，辨識後即丟棄。

- 另有 **members** 表列出兩位成員的 auth id（RLS：成員可讀、不可寫）。存款與消費兩張表皆啟用 RLS：只有 `members` 內的帳號可讀寫全部列（兩人共用一個錢包，不按記錄者隔離）；即使有人註冊成功也看不到資料。匿名不可存取。
- 需明確 `GRANT` 給 `authenticated` 角色（上一個專案曾因 Supabase 預設不自動 expose 新表而 401，此處不重蹈）。
- 餘額不存表，前端以 Σdeposits − Σexpenses 計算。
- 分類的圖示與顏色是前端常數，不存資料庫。

### 領域模組 `ledger`（測試接縫）

純函式，無 Supabase 依賴，輸入為存款陣列與消費陣列（皆為 `{amount, date, ...}`），輸出：

- `balance(deposits, expenses)` → 整數
- `daySummaries(deposits, expenses, yearMonth)` → 該月每天的 `{expenseTotal, depositTotal}`，供日曆格子使用
- `recordsOn(deposits, expenses, date)` → 該日紀錄，依 `created_at` 排序
- `periodStats(expenses, {granularity: 'day'|'month'|'year', anchor})` → `{total, byCategory: [{category, count, amount, ratio}] 降序, trend: [{label, amount}] | null}`；`day` 時 `trend` 為 `null`

統計區間的邊界以 date-fns 的 `startOf* / endOf*` 定義，全部以字串日期比較，不涉時區。

### 資料存取層

- 一個薄薄的 `api` 模組包住 Supabase：`listAll()`（撈全部存款與消費；Supabase 單次上限 1000 列，內部以 range 分頁直到撈完）、`createDeposit / updateDeposit / deleteDeposit`、`createExpense / updateExpense / deleteExpense`。
- 每次寫入成功後重新 `listAll()`，不做樂觀更新或即時訂閱（v1 不需要）。
- 網路或權限錯誤統一轉成使用者可讀的提示（「無法連線，請稍後再試」）。

### UI 結構

- 底部兩個 tab：記帳（預設）、分析。
- **今天的更新**：App 回到前景（`visibilitychange`）時重算「今天」並重撈全部紀錄（不是即時訂閱）。跨過午夜時，選中日與分析頁錨點若仍等於舊的今天就跟著換成新的今天，刻意選的其他日期不變；已打開的紀錄表單日期不動。
- **記帳頁**：餘額卡 → 月份列（‹ 2026 年 9 月 › + 回到本日）→ 月曆格（週一起始，格內紅色消費小計、綠色 +存款）→ 選中日紀錄清單 → 右下「+」浮動按鈕。
- **紀錄表單**：底部滑出 sheet，由上到下：頂列（新增模式為「消費 | 存款」切換；編輯模式為左「刪除」、中「修改消費／修改存款」）與右上 × → 金額顯示 → 日期（原生 date input，預設選中日）→ AI 開關（僅消費；藍色四角星，見「收據辨識與 AI 分類」）→ 分類（八個圖示按鈕 4×2，消費限定；AI 開啟時停用並取消選取）→ 內容（消費限定、選填）→ App 內建 3×4 數字鍵盤（1–9、0、退格、✓）。金額欄只是顯示，不叫出系統鍵盤；鍵盤規則在 `src/lib/amountInput.js`：空白時按 0 忽略、上限 7 位數、無小數與加減運算。✓ 即儲存，金額空白或 0 時停用。點內容欄換成系統文字鍵盤、數字鍵盤收起；點金額或在內容欄按 Enter／完成則收起文字鍵盤回到數字鍵盤，不送出。× 與點背景都直接關閉並捨棄輸入，不詢問。刪除與登出都先以 `window.confirm` 確認。
- **分析頁**：區間列（日 / 月 / 年切換 + ‹ › 翻頁 + 依粒度顯示「回到本日／本月／今年」）→ 甜甜圈圖（自繪 SVG：七片以內用 Chart.js 反而難控制外圈標籤；中心畫總額，外圈標籤為百分比 + 圖示，佔比 < 4% 的片不標、由下方明細列表補足）→ 分類明細列表（每列含百分比，四捨五入同甜甜圈圖；列尾灰色 ›，點列開啟分類消費清單）→ 趨勢柱狀圖（月：31 根以內；年：12 根；日：不渲染）。
- **分類消費清單**：底部滑出 sheet（半透明背景，× 或點背景關閉），最高約螢幕 85%，內容超出時在 sheet 內捲動。頂列為分類圖示 + 名稱 + ×，下一行灰字「區間標題 · N 筆 · $金額」（區間標題同分析頁頂端；筆數金額同分類明細）。每列：日期（月、年粒度顯示「10/3」，日粒度不顯示）、內容（未填則灰字顯示分類名稱）、金額；不分組、無總計列、無百分比。唯讀，點列無動作。清單由目前的消費紀錄、統計區間與分類即時算出；變成 0 筆時不關閉，顯示空狀態。
- 視覺：淺藍主色（約 `#8EC5E3`）頂欄、白色圓角卡片、消費紅、存款綠、八分類各一固定顏色。手機優先，桌機時內容置中、最大寬度約 480–640px。

### 收據辨識與 AI 分類（見 ADR-0004、ADR-0005）

- **AI 開關**：只在消費的紀錄表單中出現，圖示為藍色四角星。開啟時八個分類按鈕停用且取消選取，不再預設「食物」；關閉時回到手動模式，預設「食物」。開關狀態存在各自裝置的 localStorage，兩位成員互不影響；裝置首次使用預設開啟。
- **AI 分類流程**：按 ✓ 存檔時，若 AI 開啟且內容有文字，呼叫 Edge Function，由 Jev 依內容判斷分類，寫入 `category`、`category_source = ai`、`ai_model`。手動新增的消費也適用。
- **內容空白**：AI 開啟但內容為空時不存檔，跳出提示「請填寫內容，或關閉 AI 改手動選分類」。確認後只關閉提示，開關維持開啟。
- **失敗或逾時**（約 3 秒）：跳出視窗說明「AI 選擇失敗／逾時」。確認後自動關閉 AI 開關，回到手動模式（分類預設「食物」）。已輸入的金額、日期、內容保留，不存檔。開關以關閉狀態記住，下次開 APP 仍是關閉。
- **改分類**：成員事後把 AI 判斷的消費改為其他分類，`category_source` 改為 `manual`，星形標示消失。
- **收據辨識**：紀錄表單提供「拍照」與「相簿」入口（僅新增消費）。圖片經 Edge Function 交給視覺模型擷取金額、消費時間、店名、發票號碼、統編、銷售額、稅額、品項、付款方式。辨識後顯示可編輯的預覽，成員確認才存檔，`source = receipt`。
- **收據分類**：預覽中的分類同樣依 AI 開關決定（開啟由 Jev 判斷，關閉由成員選）。
- **重複阻擋**：`invoice_no` 已存在時，提示「這張發票已記過」並阻止存入。只對有發票號碼的收據生效。
- **消費時間與日期**：收據的 `purchased_at` 只存不顯示（收據詳情除外）；`date` 仍由成員選擇，預設為選中日，兩者可以不同。
- **收據詳情**：收據來源的消費，檢視時顯示店名、消費時間、發票號碼與品項明細（唯讀）。
- **錯誤**：Edge Function 失敗、逾時或網路中斷，一律以上述失敗視窗說明，並自動關閉 AI 開關。

## Testing Decisions

- 好的測試只驗證外部可觀察行為：給定存款與消費陣列，斷言餘額、每日小計、區間統計的輸出；不測內部資料結構或呼叫順序。
- **只測 `src/lib/` 的純函式**（主要是 `ledger` 領域模組，另有紀錄表單數字鍵盤規則 `amountInput`），用 Vitest，不為 Vue 元件加測試框架。`ledger` 案例至少涵蓋：空資料；只有存款；只有消費；跨月／跨年邊界（1/31、12/31、閏年 2/29）；同日多筆排序；分類佔比合計為 100%；`day` 粒度 `trend` 為 `null`；年粒度 12 個月缺月補 0。
- Supabase 存取層與 Vue 元件不寫自動化測試，以瀏覽器實際操作驗證（登入、記一筆、改一筆、刪一筆、兩個帳號互看、加到主畫面）。
- Edge Function 與 AI 呼叫不寫自動化測試，以實際操作驗證：成功、逾時、內容空白、重複發票、收據預覽後存檔。
- 本 repo 為全新專案，無既有測試可參考。

## Out of Scope

- 週統計區間
- AA 對帳（各成員存款累計、差額、誰該補錢）
- 退款作為獨立概念（以修改原消費金額處理）
- 離線記帳與同步
- 即時訂閱（另一人記帳後不重新整理即更新）
- 預算、上期比較、匯出
- 通用的搜尋與多條件篩選（分析頁的分類消費清單是唯一的下鑽例外）
- 在分類消費清單中編輯或刪除消費（清單唯讀，修改請回記帳頁）
- 自訂分類、分類圖示可改
- 小數金額、多幣別
- 回收桶、復原
- 第三個以上的成員、公開註冊
- 載具自動同步消費（暫緩，見「未來可能擴充」）

## 未來可能擴充：載具自動同步

2026-11-20 討論後決定暫緩，先記錄結論，日後要做時從這裡接續。

- **做法**：店員掃載具條碼後，店家 POS 把發票上傳到財政部電子發票整合服務平台；APP 以使用者綁定的手機條碼與驗證碼，向平台的載具 API 查詢消費明細並寫入消費。不是即時推送，延遲取決於店家上傳速度（未查證）。
- **前置條件**：向財政部財政資訊中心申請 AppID 與 APIKey。規格文件的對象寫「開發者或開發廠商」，沒有明文排除個人，但個人能否核准未確認；較新規格提到平台會驗證申請開通的固定 IP，而 Supabase Edge Function 沒有固定對外 IP，載具查詢 API 是否適用此限制也未確認。需先向財資中心詢問。
- **架構影響**：手機條碼與驗證碼必須存在伺服器端；需要 Edge Function 與 pg_cron 排程；背景執行時沒有裝置可讀本機設定，AI 分類開關屆時要存資料庫。
- **資料模型**：`source` 已預留「載具」值；以發票號碼避免與收據拍照重複入帳。
- **費用**：Edge Function 與排程在 Supabase 免費方案內；載具 API 未查到收費。
- 參考：[電子發票應用 API 規格](https://www.einvoice.nat.gov.tw/static/ptl/ein_upload/attachments/1693297176294_0.pdf)、[使用規範](http://www.rootlaw.com.tw/LawArticle.aspx?LawID=A040070021016800-1130522)。

## Further Notes

- 本機無 `gh` CLI 且 repo 未設定 issue tracker，spec 以本檔案代替 issue；若之後跑 `/setup-matt-pocock-skills`，可將本檔內容搬進 GitHub Issues。
- Supabase publishable key 出現在前端 bundle 是預期行為；安全邊界是 RLS + `members` 表；關閉註冊只是保險。
- 上一個專案（poyang-schedule）的 FullCalendar 版本踩雷與 GRANT 踩雷都記在該專案記憶中；本專案不用 FullCalendar（月曆自己畫，需求只有月格 + 小計），但 GRANT 要記得做。
- 建置後仍需成員手動完成：GitHub repo Settings → Secrets 填入 `VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`；Pages source 改為 GitHub Actions；兩支手機各自「加到主畫面」。
