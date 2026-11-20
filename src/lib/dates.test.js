import { describe, it, expect } from 'vitest'
import { fmtPurchasedAt } from './dates.js'

describe('fmtPurchasedAt', () => {
  it('把 ISO 時間顯示成台北時間（與執行環境時區無關）', () => {
    // UTC 06:30 = 台北 14:30
    expect(fmtPurchasedAt('2026-03-05T06:30:00Z')).toBe('2026/03/05 14:30')
  })

  it('+08:00 的時間維持原本的牆上時間', () => {
    expect(fmtPurchasedAt('2026-03-05T14:30:00+08:00')).toBe('2026/03/05 14:30')
  })

  it('UTC 晚間跨日後顯示台北的隔天', () => {
    expect(fmtPurchasedAt('2026-03-05T20:15:00Z')).toBe('2026/03/06 04:15')
  })

  it('午夜顯示 00 而不是 24', () => {
    expect(fmtPurchasedAt('2026-03-05T16:05:00Z')).toBe('2026/03/06 00:05')
  })

  it('空值或無法解析時回傳 null', () => {
    expect(fmtPurchasedAt(null)).toBeNull()
    expect(fmtPurchasedAt('')).toBeNull()
    expect(fmtPurchasedAt('不是時間')).toBeNull()
  })
})
