// 加到主畫面的 App 會一直停在舊頁面：開啟與回到前景時比對線上版本，有新版就重新載入。
import { onBeforeUnmount, onMounted } from 'vue'
import { assetFingerprint, shouldReload } from '../lib/appVersion.js'

const RELOADED_KEY = 'reloaded-for-version'
const current = assetFingerprint(document.head.innerHTML)
let holds = 0

// 有未送出輸入的畫面（表單、待拿回清單、登入頁）開著時不重新載入，等下次回到前景再檢查
export function useHoldUpdate() {
  onMounted(() => { holds += 1 })
  onBeforeUnmount(() => { holds -= 1 })
}

export async function checkForUpdate() {
  if (!current) return
  try {
    // cache: 'reload' 略過並更新瀏覽器快取，接著的重新載入才不會又拿到舊頁面
    const res = await fetch(import.meta.env.BASE_URL, { cache: 'reload' })
    if (!res.ok) return
    const latest = assetFingerprint(await res.text())
    const reloadedFor = sessionStorage.getItem(RELOADED_KEY)
    if (!shouldReload({ current, latest, reloadedFor, held: holds > 0 })) return
    sessionStorage.setItem(RELOADED_KEY, latest)
    location.reload()
  } catch {
    // 離線或連線失敗：照常使用目前版本
  }
}
