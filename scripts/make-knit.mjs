// 產生聖誕主題的針織圖紋 src/themes/knit.svg。改圖紋後執行：node scripts/make-knit.mjs
import { writeFileSync } from 'node:fs'

const COLORS = { '.': '#245843', c: '#fbf3e2', r: '#c94632', g: '#e8bd5e' }
const PATTERN = [
  '................................',
  'r...r...r...r...r...r...r...r...',
  '.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r',
  '..r...r...r...r...r...r...r...r.',
  '................................',
  '.......c...............g........',
  '.......c...............c........',
  '..c.c..c..c.c.........ccc.......',
  '...cc..c..cc.........ccccc......',
  '..ccc..c..ccc.........ccc.......',
  '......ccc............ccccc......',
  '.ccccccccccccc......ccccccc.....',
  '......ccc............ccccc......',
  '..ccc..c..ccc.......ccccccc.....',
  '...cc..c..cc.......ccccccccc....',
  '..c.c..c..c.c..........c........',
  '.......c...............c........',
  '.......c...............c........',
  '................................',
  '..r...r...r...r...r...r...r...r.',
  '.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r',
  'r...r...r...r...r...r...r...r...',
]
const W = 20 // 一針的寬
const H = 17 // 一針的行高（V 形下緣會疊到下一行）

// 每格一個 V 形針目；同色合併成一條 path
const paths = Object.entries(COLORS).map(([key, fill]) => {
  let d = ''
  PATTERN.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === key) d += `M${x * W + 1} ${y * H}l9 11 9-11v11l-9 11-9-11z`
  }))
  return `<path fill="${fill}" d="${d}"/>`
})
const w = W * PATTERN[0].length
const h = H * PATTERN.length
writeFileSync(
  new URL('../src/themes/knit.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="#1a4332" d="M0 0h${w}v${h}H0z"/>${paths.join('')}</svg>\n`,
)
