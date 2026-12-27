// Génère les PNG du manifeste à partir de public/icon.svg.
const { chromium } = require('playwright'), fs = require('fs')
;(async () => { const b = await chromium.launch(), svg = fs.readFileSync('public/icon.svg', 'utf8')
  for (const [f, s, k] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable', 512, 0], ['apple-touch-icon', 180, 0]]) {
    const p = await b.newPage({ viewport: { width: s, height: s } }), x = k ? svg : svg.replace('rx="112"', '')
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px}</style>${x}`); await p.screenshot({ path: `public/${f}.png`, omitBackground: true }) }
  await b.close() })()
