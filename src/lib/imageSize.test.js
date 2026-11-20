import { describe, it, expect } from 'vitest'
import { fitSize } from './imageSize.js'

describe('收據縮圖尺寸', () => {
  it('長邊超過上限時等比縮到上限', () => {
    expect(fitSize(3200, 2400, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitSize(2400, 4000, 1600)).toEqual({ width: 960, height: 1600 })
  })
  it('沒超過上限就不放大', () => {
    expect(fitSize(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
  it('短邊四捨五入且至少 1', () => {
    expect(fitSize(5000, 1001, 1600)).toEqual({ width: 1600, height: 320 })
    expect(fitSize(100000, 10, 1600)).toEqual({ width: 1600, height: 1 })
  })
})
