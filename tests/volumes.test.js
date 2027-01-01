const { test } = require('node:test')
const assert = require('node:assert/strict')
test('Edición de tomos', () => {
  const volumes = require('../src/shared/volumes')
  const all = Array.from({ length: 30 }, (_, i) => ({ n: String(i + 1) }))
  assert(volumes.validate([{ title: 'Tomo', chapters: [{ n: '../1' }] }]))
  const books = volumes.create(all, 0, 10, 1)
  volumes.range(all, books, 0, 0, 7)
  assert.deepEqual(
    books.map((b) => b.chapters.length),
    [8, 12, 10],
  )
  assert.equal(books[1].chapters[0].n, '9')
  volumes.move(all, books, [all[1], all[4]], null)
  assert.deepEqual(volumes.free(all, books), [all[1], all[4]])
  volumes.move(all, books, [all[4], all[1]], books[2])
  assert.equal(books[2].chapters[0].n, '2')
  assert.equal(volumes.validate(books), '')
  for (const title of ['../escape', 'Tomo 1', 'CON', 'Papelera créditos', 'archivo.']) {
    assert(volumes.validate([...books, { title, chapters: [{ n: '99' }] }]))
  }
  assert(volumes.validate(volumes.create(all, 3, 10, 1)))
  assert.equal(volumes.create(all, 1, 10, 1).length, 30)
  assert.equal(volumes.create(all, 2, 10, 1, 'Serie')[0].chapters.length, 30)
  assert(volumes.validate([...books, { title: 'Extra', chapters: [all[0]] }]))
})
