// 目前的主題。換回原本的淺藍風格：改成 'default' 再 push 即可。
// 可用值：'default'、'christmas'（樣式在 src/themes/）
const THEME = 'christmas'

export function applyTheme() {
  const root = document.documentElement
  root.dataset.theme = THEME
  // 手機狀態列顏色跟著頂欄走
  const sky = getComputedStyle(root).getPropertyValue('--sky').trim()
  if (sky) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sky)
}
