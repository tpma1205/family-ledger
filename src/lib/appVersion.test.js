import { describe, expect, it } from 'vitest'
import { assetFingerprint, shouldReload } from './appVersion.js'

const page = (js, css) => `<link rel="icon" href="/family-ledger/icon.svg" />
<script type="module" crossorigin src="/family-ledger/assets/${js}"></script>
<link rel="stylesheet" crossorigin href="/family-ledger/assets/${css}">`

describe('assetFingerprint', () => {
  it('JS 或 CSS 任一改變就視為不同版本', () => {
    const base = assetFingerprint(page('index-a.js', 'index-a.css'))
    expect(assetFingerprint(page('index-a.js', 'index-a.css'))).toBe(base)
    expect(assetFingerprint(page('index-b.js', 'index-a.css'))).not.toBe(base)
    expect(assetFingerprint(page('index-a.js', 'index-b.css'))).not.toBe(base)
  })
  it('沒有 build 產物時是空字串', () => {
    expect(assetFingerprint('<script type="module" src="/src/main.js"></script>')).toBe('')
  })
})

describe('shouldReload', () => {
  const base = { current: 'a', latest: 'b', reloadedFor: null, held: false }
  it('有新版就重新載入', () => expect(shouldReload(base)).toBe(true))
  it('版本相同不動', () => expect(shouldReload({ ...base, latest: 'a' })).toBe(false))
  it('讀不到版本不動', () => {
    expect(shouldReload({ ...base, latest: '' })).toBe(false)
    expect(shouldReload({ ...base, current: '' })).toBe(false)
  })
  it('填寫中不打斷', () => expect(shouldReload({ ...base, held: true })).toBe(false))
  it('同一版只重新載入一次', () => expect(shouldReload({ ...base, reloadedFor: 'b' })).toBe(false))
})
