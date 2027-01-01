const { test } = require('node:test')
const assert = require('node:assert/strict')
test('Clasificación de créditos', () => {
  const { classify, signature } = require('../src/services/credits')
  const pixels = Buffer.from(Array.from({ length: 768 }, (_, i) => i % 256))
  const pages = ['1', '2', '3'].map((chapter) => ({
    file: chapter + '/002.jpg',
    chapter,
    pixels,
    index: 1,
    remaining: 15,
    ratio: 1.6,
  }))
  assert.equal(classify(pages)[0].separate, true)
  assert.equal(classify(pages.slice(0, 2))[0].pending, true)
  assert.deepEqual(classify(pages.map((page) => ({ ...page, index: 0 }))), [])
  assert.deepEqual(classify(pages.map((page) => ({ ...page, pixels: Buffer.alloc(768) }))), [])
  assert.equal(classify(pages, { [signature(pages[0])]: false })[0].separate, false)
  assert.equal(classify([pages[0]], { [signature(pages[0])]: true })[0].separate, true)
  assert.equal(classify(pages.map((page) => ({ ...page, ratio: 0.7 })))[0].pending, true)
})
