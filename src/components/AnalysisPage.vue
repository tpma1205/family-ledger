<script setup>
import { ref, computed } from 'vue'
import { useLedger } from '../composables/useLedger.js'
import { useToday, followToday } from '../composables/useToday.js'
import { periodStats, categoryExpenses } from '../lib/ledger.js'
import { shiftDay, shiftMonthKeepDay, shiftYearKeepDay, formatDate, formatYearMonth } from '../lib/dates.js'
import { fmtMoney } from '../lib/money.js'
import { categoryOf } from '../lib/categories.js'
import DoughnutChart from './DoughnutChart.vue'
import TrendChart from './TrendChart.vue'
import CategoryIcon from './CategoryIcon.vue'
import CategoryExpenseSheet from './CategoryExpenseSheet.vue'

const { expenses } = useLedger()

const today = useToday()
const granularity = ref('month')
const anchor = ref(today.value)
followToday(anchor)

const stats = computed(() => periodStats(expenses.value, { granularity: granularity.value, anchor: anchor.value }))

// 每種粒度的行為集中在一張表
const GRANULARITIES = [
  { key: 'day', label: '日', prefixLen: 10, nowLabel: '回到本日', shift: shiftDay, title: formatDate, trendTitle: null },
  { key: 'month', label: '月', prefixLen: 7, nowLabel: '回到本月', shift: shiftMonthKeepDay, title: (d) => formatYearMonth(d.slice(0, 7)), trendTitle: '每日消費' },
  { key: 'year', label: '年', prefixLen: 4, nowLabel: '回到今年', shift: shiftYearKeepDay, title: (d) => `${d.slice(0, 4)} 年`, trendTitle: '每月消費' },
]
const current = computed(() => GRANULARITIES.find((g) => g.key === granularity.value))

const title = computed(() => current.value.title(anchor.value))
const trendTitle = computed(() => current.value.trendTitle)
const shift = (delta) => (anchor.value = current.value.shift(anchor.value, delta))
// 分類消費清單：只記住開的是哪個分類，清單隨紀錄與區間即時重算
const openCategory = ref(null)
const openCategoryExpenses = computed(() =>
  openCategory.value && categoryExpenses(expenses.value, { granularity: granularity.value, anchor: anchor.value, category: openCategory.value }),
)
const isNow = computed(() => anchor.value.slice(0, current.value.prefixLen) === today.value.slice(0, current.value.prefixLen))
</script>

<template>
  <header class="sky">
    <div class="seg" role="tablist">
      <button
        v-for="g in GRANULARITIES"
        :key="g.key"
        role="tab"
        :aria-selected="granularity === g.key"
        :class="{ on: granularity === g.key }"
        @click="granularity = g.key"
      >{{ g.label }}</button>
    </div>
    <div class="nav">
      <button class="arrow" aria-label="上一個" @click="shift(-1)">‹</button>
      <span class="title">{{ title }}</span>
      <button class="arrow" aria-label="下一個" @click="shift(1)">›</button>
    </div>
    <button v-if="!isNow" class="now" @click="anchor = today">{{ current.nowLabel }}</button>
  </header>

  <section class="card doughnut">
    <DoughnutChart :by-category="stats.byCategory" :total="stats.total" />
  </section>

  <section class="card">
    <h3>分類明細</h3>
    <p v-if="!stats.byCategory.length" class="empty">這段期間沒有消費。</p>
    <ul v-else>
      <li v-for="c in stats.byCategory" :key="c.category">
        <button class="row" @click="openCategory = c.category">
          <CategoryIcon :category="c.category" :size="30" />
          <span class="name">{{ categoryOf(c.category).label }}</span>
          <span class="count num">{{ c.count }} 筆</span>
          <span class="pct num">{{ Math.round(c.ratio * 100) }}%</span>
          <span class="amount num">${{ fmtMoney(c.amount) }}</span>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      </li>
    </ul>
  </section>

  <section v-if="stats.trend" class="card">
    <h3>{{ trendTitle }}</h3>
    <TrendChart :trend="stats.trend" />
  </section>

  <CategoryExpenseSheet
    v-if="openCategory"
    :category="openCategory"
    :records="openCategoryExpenses"
    :period-title="title"
    :show-date="granularity !== 'day'"
    @close="openCategory = null"
  />
</template>

<style scoped>
.sky {
  --sky-overlap: 24px; /* 下方甜甜圈卡片往上疊的高度 */
  background: var(--sky);
  color: var(--sky-ink);
  padding: calc(env(safe-area-inset-top) + 12px) 20px 40px;
  display: grid;
  gap: 12px;
  justify-items: center;
}
.seg { display: flex; background: var(--seg-tint); border-radius: 999px; padding: 3px; }
.seg button { width: 56px; height: 30px; border-radius: 999px; font-size: 14px; color: var(--sky-ink); }
.seg button.on { background: var(--card); color: var(--seg-on-ink); font-weight: 500; }
.nav { display: flex; align-items: center; gap: 4px; }
.arrow { width: 36px; height: 36px; font-size: 24px; border-radius: 50%; }
.title { font-size: 20px; font-weight: 500; min-width: 160px; text-align: center; }
.now { font-size: 12px; border: 1px solid var(--sky-line); border-radius: 999px; padding: 3px 10px; }

.card { margin: 12px 12px 0; background: var(--card); border-radius: var(--radius); padding: 14px; }
.card.doughnut { margin-top: -24px; padding: 8px 8px 4px; }
h3 { margin: 0 0 10px; font-size: 14px; font-weight: 500; color: var(--muted); }
ul { list-style: none; margin: 0; padding: 0; }
.row { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 4px; margin: 0 -4px; box-sizing: content-box; text-align: left; border-radius: 10px; }
.row:active { background: var(--page); }
li + li { border-top: 1px solid var(--hair); }
.name { flex: 1; font-size: 15px; }
.count { font-size: 13px; color: var(--muted); }
.pct { font-size: 13px; color: var(--muted); min-width: 36px; text-align: right; }
.amount { font-size: 16px; font-weight: 500; min-width: 80px; text-align: right; }
.chevron { font-size: 20px; line-height: 1; color: var(--muted); margin-left: -4px; }
.empty { margin: 0; color: var(--muted); font-size: 14px; }
</style>
