// 從 index.html 取出 build 產物的檔名（含雜湊）當作版本；開發伺服器沒有產物，回傳空字串
export function assetFingerprint(html) {
  const found = html.match(/\/assets\/[^"'\s>]+\.(?:js|css)/g) ?? []
  return [...new Set(found)].sort().join(' ')
}

// latest 空白代表拿到的不是正常頁面；reloadedFor 是上次為了哪一版重新載入，避免拿到舊快取時無限重載
export function shouldReload({ current, latest, reloadedFor, held }) {
  return Boolean(current && latest) && latest !== current && latest !== reloadedFor && !held
}
