// 收據圖片縮放尺寸：長邊不超過 maxEdge，等比，不放大。
export function fitSize(width, height, maxEdge = 1600) {
  const longest = Math.max(width, height)
  if (longest <= maxEdge) return { width, height }
  const k = maxEdge / longest
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}
