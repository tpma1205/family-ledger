<script setup>
// 藍色四角星（自繪，非任何廠商標誌）。有 label 時當作圖片報讀，否則純裝飾。
defineProps({ size: { type: Number, default: 14 }, label: String })
</script>

<template>
  <svg
    class="ai-star"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  >
    <path d="M12 1.5C12.7 7.6 16.4 11.3 22.5 12 16.4 12.7 12.7 16.4 12 22.5 11.3 16.4 7.6 12.7 1.5 12 7.6 11.3 11.3 7.6 12 1.5Z" />
  </svg>
</template>

<style scoped>
.ai-star { flex: none; fill: #3f7fe0; vertical-align: -2px; }
</style>
