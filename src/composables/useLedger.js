import { ref, computed } from 'vue'
import * as api from '../lib/api.js'
import { balance, expectedCash, pendingAdvances } from '../lib/ledger.js'
import { useToast } from './useToast.js'

const deposits = ref([])
const expenses = ref([])
const members = ref([])
const loading = ref(false)
const error = ref('')
// 「曾經成功載入過」：之後的背景重撈失敗時，畫面繼續顯示舊資料
const loaded = ref(false)
// 最近一次 refresh 是否失敗（不含寫入失敗）
const loadFailed = ref(false)
// 只採用最後一次發出的 refresh 結果；reset 後也會丟掉還在路上的回應
let seq = 0

async function refresh() {
  const mine = ++seq
  loading.value = true
  error.value = ''
  try {
    const data = await api.listAll()
    if (mine !== seq) return
    deposits.value = data.deposits
    expenses.value = data.expenses
    members.value = data.members
    loaded.value = true
    loadFailed.value = false
  } catch (e) {
    if (mine !== seq) return
    error.value = e.message
    loadFailed.value = true
  } finally {
    if (mine === seq) loading.value = false
  }
}

// 登出時清掉，下一次登入重新走「讀取中 → 金額」
function reset() {
  seq++
  deposits.value = []
  expenses.value = []
  members.value = []
  loading.value = false
  error.value = ''
  loaded.value = false
  loadFailed.value = false
}

// 寫入後一律重新撈全部，兩人資料量小，這比樂觀更新單純
async function mutate(action) {
  error.value = ''
  try {
    await action()
    await refresh()
    return true
  } catch (e) {
    error.value = e.message
    return false
  }
}

// 更新筆數比要求的少，表示另一位成員已先動過（例如已拿走現金），重撈後提醒成員
async function markReimbursed(ids, date) {
  let missed = 0
  const ok = await mutate(async () => {
    const updated = await api.markReimbursed(ids, date)
    missed = ids.length - updated.length
  })
  if (ok && missed > 0) useToast().show(`有 ${missed} 筆已由對方更新，請確認後再拿錢`, 5000)
  return ok
}

export function useLedger() {
  return {
    deposits,
    expenses,
    members,
    loading,
    loaded,
    loadFailed,
    error,
    walletBalance: computed(() => balance(deposits.value, expenses.value)),
    pending: computed(() => pendingAdvances(expenses.value)),
    walletCash: computed(() => expectedCash(deposits.value, expenses.value)),
    refresh,
    reset,
    create: (kind, fields) => mutate(() => api.createRecord(kind, fields)),
    update: (kind, id, fields) => mutate(() => api.updateRecord(kind, id, fields)),
    remove: (kind, id) => mutate(() => api.deleteRecord(kind, id)),
    markReimbursed,
  }
}
