// 收據圖片前處理（瀏覽器專用）：縮到長邊 1600px 並轉 JPEG，回傳 base64（不含 data: 前綴）。
import { fitSize } from './imageSize.js'

export const MAX_EDGE = 1600

export async function fileToJpegBase64(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const { width, height } = fitSize(bitmap.width, bitmap.height, MAX_EDGE)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    return dataUrl.slice(dataUrl.indexOf(',') + 1)
  } finally {
    bitmap.close?.()
  }
}
