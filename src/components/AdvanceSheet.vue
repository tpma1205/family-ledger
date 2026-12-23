<script setup>
import { ref, computed, watch } from 'vue'
import { categoryOf } from '../lib/categories.js'
import { formatShortDate } from '../lib/dates.js'
import { fmtMoney } from '../lib/money.js'
import { sum } from '../lib/ledger.js'
import { useHoldUpdate } from '../composables/useAutoUpdate.js'

useHoldUpdate()

// 待拿回清單：pending 由父層即時算好傳入（pendingAdvances 的輸出）
const props = defineProps({ pending: Object, members: Array, myId: String, busy: Boolean })
const emit = defineEmits(['reimburse', 'close'])

const nameOf = (id) => (id === props.myId ? '我' : props.members.find((m) => m.id === id)?.display_name || '對方')

// 自己的代墊排在最前面
const groups = computed(() =>
  [...props.pending.groups].sort((a, b) => (b.memberId === props.myId) - (a.memberId === props.myId)),
)
const records = computed(() => props.pending.groups.flatMap((g) => g.records))

const checkedIds = ref([])
const checkedRecords = computed(() => records.value.filter((r) => checkedIds.value.includes(r.id)))
const checkedTotal = computed(() => sum(checkedRecords.value))

// 重撈後已不在清單的紀錄一併取消勾選；寫入失敗時清單不變，勾選因此保留
watch(records, () => {
  checkedIds.value = checkedRecords.value.map((r) => r.id)
})

const submit = () => emit('reimburse', checkedRecords.value.map((r) => r.id))
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="待拿回清單">
      <div class="head">
        <h2>待拿回</h2>
        <button type="button" class="close" aria-label="關閉" @click="emit('close')">×</button>
      </div>
      <p class="sub num">{{ pending.count }} 筆 · ${{ fmtMoney(pending.total) }}</p>

      <div class="scroll">
        <section v-for="g in groups" :key="g.memberId">
          <h3>
            <span>{{ nameOf(g.memberId) }}</span>
            <span class="num">${{ fmtMoney(g.total) }}</span>
          </h3>
          <ul>
            <li v-for="r in g.records" :key="r.id">
              <label class="row">
                <input v-model="checkedIds" type="checkbox" :value="r.id" :disabled="busy" />
                <span class="date num">{{ formatShortDate(r.date) }}</span>
                <span class="note" :class="{ fallback: !r.note }">{{ r.note || categoryOf(r.category).label }}</span>
                <span class="amount num">${{ fmtMoney(r.amount) }}</span>
              </label>
            </li>
          </ul>
        </section>
      </div>

      <div class="foot">
        <button type="button" class="submit num" :disabled="busy || !checkedRecords.length" @click="submit">
          標記為已拿回 ${{ fmtMoney(checkedTotal) }}
        </button>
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
  max-height: 85dvh;
  background: var(--card);
  border-radius: 20px 20px 0 0;
  padding: 14px 18px 0;
  display: flex;
  flex-direction: column;
  animation: rise .22s ease-out;
}
@keyframes rise { from { transform: translateY(40px); opacity: 0; } }

.head { display: flex; align-items: center; gap: 10px; min-height: 40px; }
h2 { flex: 1; margin: 0; font-size: 17px; font-weight: 500; }
.close { width: 36px; height: 36px; flex: none; border-radius: 50%; font-size: 24px; line-height: 1; color: var(--muted); }
.close:active { background: var(--page); }
.sub { margin: 4px 0 10px; font-size: 13px; color: var(--muted); }

/* 清單在 sheet 內捲動，按鈕固定在底部 */
.scroll { margin: 0 -18px; padding: 0 18px; overflow-y: auto; overscroll-behavior: contain; }
section + section { margin-top: 14px; }
h3 { display: flex; justify-content: space-between; margin: 0; padding: 6px 0; font-size: 14px; font-weight: 500; }
ul { list-style: none; margin: 0; padding: 0; }
li { border-top: 1px solid var(--hair); }
.row { display: flex; align-items: center; gap: 12px; padding: 12px 0; cursor: pointer; }
.row input { flex: none; width: 20px; height: 20px; margin: 0; accent-color: var(--sky-deep); }
.date { flex: none; min-width: 40px; font-size: 13px; color: var(--muted); }
.note { flex: 1; min-width: 0; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.note.fallback { color: var(--muted); }
.amount { font-size: 16px; font-weight: 500; }

.foot { flex: none; padding: 12px 0 calc(14px + env(safe-area-inset-bottom)); }
.submit { width: 100%; padding: 13px; border-radius: 12px; background: var(--sky-deep); color: #fff; font-size: 16px; font-weight: 500; }
.submit:disabled { opacity: .45; }
</style>
