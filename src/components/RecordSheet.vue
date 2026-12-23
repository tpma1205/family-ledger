<script setup>
import { ref, computed } from 'vue'
import { CATEGORIES } from '../lib/categories.js'
import { pressKey, isValidAmount } from '../lib/amountInput.js'
import {
  advanceFields,
  categorySourceOnEdit,
  decideSave,
  findDuplicateInvoice,
  needsReimbursedWarning,
  toExpensePayload,
} from '../lib/expenseDraft.js'
import { classifyItems, classifyNote, extractReceipt, DUPLICATE_INVOICE } from '../lib/api.js'
import { fileToJpegBase64 } from '../lib/receiptImage.js'
import { fmtMoney } from '../lib/money.js'
import { fmtPurchasedAt } from '../lib/dates.js'
import CategoryIcon from './CategoryIcon.vue'
import AiStar from './AiStar.vue'
import { useHoldUpdate } from '../composables/useAutoUpdate.js'

useHoldUpdate()

// AI 開關記在本機：各裝置獨立，首次使用預設開啟；讀不到就當開啟
const AI_PREF_KEY = 'ledger.aiCategory'
function loadAiPref() {
  try {
    return localStorage.getItem(AI_PREF_KEY) !== '0'
  } catch {
    return true
  }
}
function saveAiPref(on) {
  try {
    localStorage.setItem(AI_PREF_KEY, on ? '1' : '0')
  } catch {
    // 儲存不了就算了，下次依預設
  }
}

const props = defineProps({
  mode: { type: String, default: 'create' }, // create | edit
  record: Object, // edit 時帶入，含 kind
  defaultDate: String,
  busy: Boolean,
  expenses: { type: Array, default: () => [] }, // 檢查重複發票、取得編輯中消費的最新內容
  members: { type: Array, default: () => [] }, // 付款選項用，[{ id, display_name }]
  myId: String,
})
const emit = defineEmits(['save', 'delete', 'close'])

const isEdit = props.mode === 'edit'
const kind = ref(props.record?.kind ?? 'expense')
const amount = ref(props.record ? String(props.record.amount) : '')
const date = ref(props.record?.date ?? props.defaultDate)
const note = ref(props.record?.note ?? '')

// 付款選項：值是代墊人的 id，null 為共同錢包；新增時一律預設共同錢包。
// 成員資料還沒載入時沒有 id 可用，該選項先停用
const REIMBURSED_WARNING = '這筆已拿回，請確認錢包現金是否需要補差額'
// 編輯中的消費以帳上最新內容為準（開著表單時可能背景重撈）；已被刪除就沿用打開時的內容
const liveRecord = computed(() =>
  (props.record?.kind === 'expense' && props.expenses.find((e) => e.id === props.record.id)) || props.record,
)
// undefined 表示成員沒改付款選項，跟著最新內容走；改過就保留成員的選擇
const pickedPayer = ref(undefined)
const advancedBy = computed(() => (pickedPayer.value === undefined ? (liveRecord.value?.advanced_by ?? null) : pickedPayer.value))
function pickPayer(value) {
  pickedPayer.value = value === (liveRecord.value?.advanced_by ?? null) ? undefined : value
}
const payOptions = computed(() => [
  { key: 'wallet', label: '共同錢包', value: null },
  { key: 'me', label: '我代墊', value: props.myId },
  { key: 'other', label: '對方代墊', value: props.myId && props.members.find((m) => m.id !== props.myId)?.id },
])

// 編輯已拿回的代墊：可改回未拿回，按 ✓ 才寫入；換了付款選項就沒有拿回狀態可顯示
const undoReimbursed = ref(false)
const reimbursed = computed(() => !!liveRecord.value?.reimbursed_on && !undoReimbursed.value)
const showReimbursed = computed(() => !!liveRecord.value?.reimbursed_on && advancedBy.value === liveRecord.value.advanced_by)

// 編輯時 AI 預設關閉並顯示目前分類；新增時依本機記憶。AI 開啟時 category 為 null（不選取）
const aiOn = ref(isEdit ? false : loadAiPref())
const category = ref(aiOn.value ? null : (props.record?.category ?? 'food'))
const classifying = ref(false)
const extracting = ref(false)
const working = computed(() => props.busy || classifying.value || extracting.value)

// 收據：辨識結果 { draft, raw, model }；成員確認（✓）才存檔
const receipt = ref(null)
const cameraInput = ref(null)
const albumInput = ref(null)

// 辨識進行中使用者改了狀態（移除收據、換存款）時，讓舊的辨識結果作廢
let pickToken = 0

function setKind(k) {
  if (extracting.value || classifying.value) return
  kind.value = k
  if (k === 'deposit') {
    pickToken++
    receipt.value = null
  }
}

function removeReceipt() {
  pickToken++
  receipt.value = null
}

// AI 失敗：提示、關閉 AI 開關改手動；新增時才記住關閉（編輯不改變新增表單的預設，同 setAi）
function failAi(message) {
  window.alert(message)
  aiOn.value = false
  category.value = manualDefault()
  if (!isEdit) saveAiPref(false)
}

async function onPickImage(e) {
  const file = e.target.files?.[0]
  e.target.value = '' // 同一張可重選
  if (!file || working.value) return
  const token = ++pickToken
  extracting.value = true
  try {
    let base64
    try {
      base64 = await fileToJpegBase64(file)
    } catch (err) {
      console.error(err)
      if (token === pickToken) window.alert('無法讀取這張圖片，請換一張')
      return
    }
    let result
    try {
      result = await extractReceipt(base64)
    } catch {
      if (token !== pickToken) return
      failAi('收據辨識失敗／逾時，已改為手動模式。金額、日期與內容都保留，請手動輸入。')
      return
    }
    if (token !== pickToken || kind.value !== 'expense') return
    if (!result.ok) {
      window.alert('無法辨識金額，請手動輸入')
      return
    }
    const { draft } = result
    receipt.value = result
    amount.value = String(draft.amount)
    if (draft.date) date.value = draft.date
    note.value = draft.merchant ?? note.value
  } finally {
    extracting.value = false
  }
}

// 編輯收據來源的消費：唯讀顯示店名、消費時間、發票號碼、品項（不顯示統編與稅額）
const savedReceipt = computed(() => {
  const r = props.record
  if (!isEdit || !r || r.kind !== 'expense' || r.source !== 'receipt') return null
  return {
    merchant: r.merchant,
    purchasedAt: fmtPurchasedAt(r.purchased_at),
    invoiceNo: r.invoice_no,
    items: Array.isArray(r.items) ? r.items : [],
  }
})

// 回到手動模式時的分類：編輯是原分類，新增是預設「食物」
const manualDefault = () => props.record?.category ?? 'food'

function setAi(on) {
  aiOn.value = on
  category.value = on ? null : manualDefault()
  // 編輯中的臨時切換不改變新增表單的預設
  if (!isEdit) saveAiPref(on)
}

// 內容欄取得焦點時換成系統文字鍵盤，其餘時間顯示自製數字鍵盤
const noteInput = ref(null)
const noteFocused = ref(false)
const keypadOpen = computed(() => !noteFocused.value)

const valid = computed(() => isValidAmount(amount.value) && !!date.value)

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok']

function press(key) {
  if (key === 'ok') return submit()
  amount.value = pressKey(amount.value, key)
}

function focusAmount() {
  noteInput.value?.blur()
}

// Enter／完成只收鍵盤，不送出；注音選字時的 Enter 不算
function onNoteEnter(e) {
  if (e.isComposing || e.keyCode === 229) return
  e.preventDefault()
  noteInput.value?.blur()
}

async function submit() {
  if (!valid.value || working.value) return
  let fields = { amount: Number(amount.value), date: date.value }
  if (kind.value === 'expense') {
    // 提醒要在呼叫 AI 之前；等 AI 時可能重撈，送出前再檢查一次，已確認過就不重複問
    const { amount: newAmount } = fields
    let confirmed = false
    const confirmChange = () => {
      if (confirmed || !needsReimbursedWarning(liveRecord.value, { amount: newAmount, advancedBy: advancedBy.value })) return true
      return (confirmed = window.confirm(REIMBURSED_WARNING))
    }
    if (!confirmChange()) return
    if (receipt.value && findDuplicateInvoice(props.expenses, receipt.value.draft.invoiceNo)) {
      window.alert(DUPLICATE_INVOICE)
      return
    }
    fields.note = note.value.trim() || null
    // 收據品項：新增時是剛辨識的品項；編輯已存的收據消費時是存下的品項（規則相同）
    const items = receipt.value ? receipt.value.draft.items : savedReceipt.value?.items
    const decision = decideSave({ aiOn: aiOn.value, note: note.value, items })
    if (decision.action === 'need-note') {
      window.alert('請填寫內容，或關閉 AI 改手動選分類')
      return
    }
    if (decision.action === 'call-ai' || decision.action === 'classify-items') {
      classifying.value = true
      try {
        let picked, model
        if (decision.action === 'classify-items') {
          // 收據依主要購買物：Jev 逐項分類，再依品項金額加總選出整張收據的分類（篩選與對應在 planItemClassification）
          const res = await classifyItems(decision.plan.names)
          picked = decision.plan.pickCategory(res.categories)
          model = res.model
        } else {
          ;({ category: picked, model } = await classifyNote(note.value.trim()))
        }
        fields.category = picked
        fields.category_source = 'ai'
        if (model) fields.ai_model = model
      } catch {
        // 內容與金額保留，不存檔
        failAi('AI 選擇失敗／逾時，已改為手動選分類。金額、日期與內容都保留，請選好分類再儲存。')
        return
      } finally {
        classifying.value = false
      }
    } else {
      fields.category = category.value
      fields.category_source = isEdit
        ? categorySourceOnEdit({
            originalCategory: props.record.category,
            originalSource: props.record.category_source,
            category: category.value,
          })
        : 'manual'
      // 編輯且沒改分類：不動來源欄位，保留原值與 ai_model
      if (isEdit && fields.category_source === props.record.category_source) delete fields.category_source
    }
    if (!isEdit) fields.source = 'manual'
    if (receipt.value) {
      const { draft, raw } = receipt.value
      fields = toExpensePayload(draft, {
        amount: fields.amount,
        category: fields.category,
        categorySource: fields.category_source,
        aiModel: fields.ai_model,
        date: fields.date,
        source: 'receipt',
        note: fields.note,
        raw,
      })
    }
    if (!confirmChange()) return
    // 手動、編輯與收據三條路徑共用；存款沒有這兩欄，不能送
    Object.assign(fields, advanceFields({ advancedBy: advancedBy.value, reimbursed: reimbursed.value, record: liveRecord.value }))
  }
  emit('save', { kind: kind.value, id: props.record?.id, fields })
}

function del() {
  const question = '確定刪除這筆紀錄？'
  if (!window.confirm(liveRecord.value.reimbursed_on ? `${REIMBURSED_WARNING}\n\n${question}` : question)) return
  emit('delete', { kind: kind.value, id: props.record.id })
}
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <div class="sheet" role="dialog" aria-modal="true" :aria-label="isEdit ? '修改紀錄' : '新增紀錄'">
      <div class="head">
        <div v-if="!isEdit" class="kind">
          <button type="button" :class="{ on: kind === 'expense' }" :disabled="working" @click="setKind('expense')">消費</button>
          <button type="button" :class="{ on: kind === 'deposit' }" :disabled="working" @click="setKind('deposit')">存款</button>
        </div>
        <template v-else>
          <button type="button" class="delete" :disabled="working" @click="del">刪除</button>
          <h2>{{ kind === 'deposit' ? '修改存款' : '修改消費' }}</h2>
        </template>
        <button type="button" class="close" aria-label="關閉" @click="emit('close')">×</button>
      </div>

      <button type="button" class="amount-field" :class="[kind, { active: keypadOpen }]" aria-label="金額" @click="focusAmount">
        <span class="currency">$</span>
        <span class="digits num" :class="{ placeholder: !amount }">{{ amount || '0' }}</span>
        <span v-if="keypadOpen" class="caret" aria-hidden="true" />
      </button>

      <label class="field">
        <span>日期</span>
        <input v-model="date" type="date" required />
      </label>

      <template v-if="kind === 'expense'">
        <div class="field">
          <span>付款</span>
          <div class="kind pay" role="radiogroup" aria-label="付款">
            <button
              v-for="o in payOptions"
              :key="o.key"
              type="button"
              role="radio"
              :aria-checked="advancedBy === o.value"
              :class="{ on: advancedBy === o.value }"
              :disabled="working || o.value === undefined"
              @click="pickPayer(o.value)"
            >{{ o.label }}</button>
          </div>
        </div>
        <div v-if="showReimbursed" class="reimbursed">
          <p role="status">{{ reimbursed ? '已拿回' : '未拿回' }}</p>
          <button type="button" :disabled="working" @click="undoReimbursed = !undoReimbursed">
            {{ reimbursed ? '改回未拿回' : '改回已拿回' }}
          </button>
        </div>
        <div v-if="!isEdit" class="receipt-bar">
          <p v-if="extracting" class="receipt-status" role="status">辨識中…</p>
          <template v-else-if="receipt">
            <p class="receipt-status">
              已辨識收據{{ receipt.draft.merchant ? `：${receipt.draft.merchant}` : '' }}
              <span v-if="receipt.draft.invoiceNo" class="muted"> · {{ receipt.draft.invoiceNo }}</span>
              <span v-if="receipt.draft.items.length" class="muted"> · {{ receipt.draft.items.length }} 項</span>
            </p>
            <button type="button" class="receipt-btn" :disabled="working" @click="removeReceipt">移除</button>
          </template>
          <template v-else>
            <button type="button" class="receipt-btn" :disabled="working" @click="cameraInput.click()">拍照</button>
            <button type="button" class="receipt-btn" :disabled="working" @click="albumInput.click()">相簿</button>
          </template>
          <input ref="cameraInput" type="file" accept="image/*" capture="environment" hidden @change="onPickImage" />
          <input ref="albumInput" type="file" accept="image/*" hidden @change="onPickImage" />
        </div>
        <div v-if="savedReceipt" class="receipt-detail">
          <p v-if="savedReceipt.merchant">店名：{{ savedReceipt.merchant }}</p>
          <p v-if="savedReceipt.purchasedAt">消費時間：{{ savedReceipt.purchasedAt }}</p>
          <p v-if="savedReceipt.invoiceNo">發票號碼：{{ savedReceipt.invoiceNo }}</p>
          <ul v-if="savedReceipt.items.length">
            <li v-for="(it, i) in savedReceipt.items" :key="i">
              <span class="it-name">{{ it.name }}<template v-if="it.qty > 1"> ×{{ it.qty }}</template></span>
              <span v-if="it.amount != null" class="num">{{ it.amount < 0 ? '-' : '' }}${{ fmtMoney(Math.abs(it.amount)) }}</span>
            </li>
          </ul>
        </div>
        <button type="button" class="ai-toggle" role="switch" :aria-checked="aiOn" :class="{ on: aiOn }" @click="setAi(!aiOn)">
          <AiStar :size="18" />
          <span class="ai-text">AI 自動分類</span>
          <span class="track" aria-hidden="true"><span class="thumb" /></span>
        </button>
        <div class="cats" :class="{ disabled: aiOn }" role="radiogroup" aria-label="分類">
          <button
            v-for="c in CATEGORIES"
            :key="c.key"
            type="button"
            role="radio"
            :disabled="aiOn"
            :aria-checked="category === c.key"
            :class="{ on: category === c.key }"
            @click="category = c.key"
          >
            <CategoryIcon :category="c.key" :size="38" />
            <span>{{ c.label }}</span>
          </button>
        </div>
        <label class="field">
          <span>內容</span>
          <input
            ref="noteInput"
            v-model="note"
            type="text"
            placeholder="選填，例如：家樂福"
            maxlength="60"
            enterkeyhint="done"
            @focus="noteFocused = true"
            @blur="noteFocused = false"
            @keydown.enter="onNoteEnter"
          />
        </label>
      </template>

      <div v-if="keypadOpen" class="keypad">
        <template v-for="k in KEYS" :key="k">
          <button v-if="k === 'back'" type="button" class="key fn" aria-label="退格" @click="press(k)">⌫</button>
          <button
            v-else-if="k === 'ok'"
            type="button"
            class="key ok"
            :aria-label="isEdit ? '儲存變更' : '儲存'"
            :disabled="!valid || working"
            @click="press(k)"
          >{{ working ? '…' : '✓' }}</button>
          <button v-else type="button" class="key num" @click="press(k)">{{ k }}</button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(34, 48, 60, .4);
  z-index: 40;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sheet {
  width: 100%;
  max-width: 520px;
  box-sizing: border-box;
  /* 一般 iPhone 不需捲動；矮螢幕（SE、橫向）退而可捲，✓ 不會被切掉 */
  max-height: 100dvh;
  overflow-x: hidden;
  overflow-y: auto;
  background: var(--card);
  border-radius: 20px 20px 0 0;
  padding: 14px 18px calc(10px + env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  /* 375×812 要同時放得下付款列與數字鍵盤，間距不宜再加大 */
  gap: 8px;
  animation: rise .22s ease-out;
}
@keyframes rise { from { transform: translateY(40px); opacity: 0; } }

.head { position: relative; display: flex; align-items: center; gap: 10px; min-height: 40px; }
/* 標題以整列置中，不受左右按鈕寬度影響 */
h2 { position: absolute; inset: 0; margin: 0; font-size: 16px; font-weight: 500; line-height: 40px; text-align: center; pointer-events: none; }
.close { margin-left: auto; width: 36px; height: 36px; flex: none; border-radius: 50%; font-size: 24px; line-height: 1; color: var(--muted); }
.close:active { background: var(--page); }
.delete { flex: none; height: 34px; padding: 0 12px; border-radius: 10px; font-size: 14px; color: var(--expense); background: var(--expense-soft); }
.delete:disabled { opacity: .6; }

.kind { flex: 1; display: flex; background: var(--page); border-radius: 12px; padding: 4px; }
.kind button { flex: 1; height: 34px; border-radius: 9px; font-size: 15px; color: var(--muted); }
.kind button.on { background: var(--card); color: var(--ink); font-weight: 500; }

.kind.pay button { height: 32px; font-size: 14px; }
.kind.pay button:disabled { opacity: .5; }

/* 左側對齊付款按鈕：標籤 36px + 間距 12px */
.reimbursed { display: flex; align-items: center; justify-content: space-between; padding-left: 48px; font-size: 14px; }
.reimbursed p { margin: 0; color: var(--muted); }
.reimbursed button { height: 32px; padding: 0 12px; border-radius: 10px; background: var(--page); color: var(--ink); }
.reimbursed button:disabled { opacity: .5; }

.amount-field {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 2px 0 6px;
  color: var(--expense);
  border-bottom: 2px solid transparent;
  margin: 0 15%;
}
.amount-field.active { border-bottom-color: currentColor; }
.amount-field.deposit { color: var(--deposit); }
.currency { font-size: 24px; font-weight: 500; }
.digits { font-size: 40px; font-weight: 500; line-height: 1.15; }
.digits.placeholder { opacity: .3; }
.caret { width: 2px; height: 36px; background: currentColor; animation: blink 1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }

.field { display: flex; align-items: center; gap: 12px; font-size: 14px; }
.field span { color: var(--muted); width: 36px; flex: none; }
.field input {
  flex: 1 1 0;
  width: 0;
  min-width: 0;
  height: 42px;
  border: 1px solid var(--hair);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 16px;
  background: var(--page);
  -webkit-appearance: none;
  appearance: none;
}
.field input[type=date] { text-align: center; }
.field input:focus, .field input:focus-visible { outline: none; border-color: var(--sky-deep); }
/* iOS date input 內部容器也要允許縮小 */
.field input::-webkit-date-and-time-value { text-align: center; min-width: 0; }

.cats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
.cats button {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  color: var(--muted);
  padding: 5px 0 4px;
  border-radius: 10px;
  opacity: .55;
}
.cats button.on { opacity: 1; color: var(--ink); font-weight: 500; background: var(--page); }
.cats.disabled button { opacity: .3; }

.receipt-bar { display: flex; align-items: center; gap: 8px; min-height: 36px; }
.receipt-status { flex: 1; min-width: 0; margin: 0; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.muted { color: var(--muted); }
.receipt-btn { flex: 1; height: 36px; border-radius: 10px; background: var(--page); font-size: 14px; color: var(--ink); }
.receipt-status + .receipt-btn { flex: none; padding: 0 14px; color: var(--muted); }
.receipt-btn:disabled { opacity: .5; }
.receipt-detail { background: var(--page); border-radius: 10px; padding: 8px 12px; font-size: 13px; color: var(--muted); }
.receipt-detail p { margin: 2px 0; }
.receipt-detail ul { list-style: none; margin: 6px 0 0; padding: 6px 0 0; border-top: 1px solid var(--hair); }
.receipt-detail li { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
.it-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ai-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 4px;
  font-size: 14px;
  color: var(--muted);
  text-align: left;
}
.ai-toggle.on { color: var(--ink); }
.ai-text { flex: 1; }
.track { width: 38px; height: 22px; border-radius: 11px; background: var(--hair); position: relative; transition: background .15s; }
.thumb { position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .15s; }
.ai-toggle.on .track { background: #3f7fe0; }
.ai-toggle.on .thumb { transform: translateX(16px); }

.keypad {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin: 0 -8px;
}
.key {
  height: 48px;
  border-radius: 10px;
  background: var(--page);
  font-size: 22px;
  font-weight: 500;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}
.key:active { background: var(--hair); }
.key.fn { font-size: 20px; color: var(--muted); }
.key.ok { background: var(--sky-deep); color: #fff; }
.key.ok:disabled { opacity: .35; }
</style>
