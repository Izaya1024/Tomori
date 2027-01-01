const { test } = require('node:test')
const assert = require('node:assert/strict')
test('Duplicados y prioridades de portadas', () => {
  const buildPlan = require('../src/shared/cover-plan')
  const items = ['a', 'b', 'c', 'd'].map((file) => ({
    file,
    hash: 'igual',
    cover: true,
    width: 20,
    height: 30,
  }))
  const books = [
    ['a', 'b'],
    ['c', 'd'],
  ].map((pages) => ({ chapters: [{ pages }] }))
  const rejected = (candidates = items, enabled = true) => [
    ...buildPlan(books, [candidates], new Set(), enabled).trash.keys(),
  ]
  assert.deepEqual(rejected(), ['b', 'd'])
  assert.deepEqual(rejected(items, false), [])
  books[0].cover = 'otra.jpg'
  assert.deepEqual(rejected(), ['a', 'b', 'd'])
  books[0].replace = false
  assert.deepEqual(rejected(), ['b', 'd'])
  assert.deepEqual(rejected(items.map((item) => ({ ...item, cover: false }))), [])
  assert.deepEqual(rejected(items.map((item) => ({ ...item, hash: item.file }))), [])
  books[1].cover = 'd'
  assert.deepEqual(rejected(), ['b', 'c'])
  books[0].decisions = { b: false }
  assert.deepEqual(rejected(), ['c'])
})
