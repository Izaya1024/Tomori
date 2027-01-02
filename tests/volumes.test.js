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

const Volumes = require('../src/shared/volumes')
const Preferences = require('../src/shared/preferences')
const format = (_, n) => 'Tomo ' + n
function sampleBooks() {
  return [1, 2, 3, 4].map((number) => ({
    number,
    title: 'Tomo ' + number,
    chapters: [{ n: String(150 + number) }],
    cover: number + '.jpg',
  }))
}
test('Renumerar respeta portadas, títulos personalizados y números anteriores', () => {
  const books = sampleBooks()
  const { next } = Volumes.rename(books, 0, 'Tomo 24', true, format)
  assert.deepEqual(
    next.map((b) => b.number),
    [24, 25, 26, 27],
  )
  assert.equal(next[2].cover, '3.jpg')
  assert.equal(books[0].number, 1)
  next[2].renamed = true
  next[2].title = 'Especial'
  const result = Volumes.rename(next, 1, '30', true, format)
  assert.deepEqual(
    result.next.map((b) => b.title),
    ['Tomo 24', 'Tomo 30', 'Especial', 'Tomo 32'],
  )
  assert.ok(Volumes.rename(next, 1, 'Tomo 24', true, format).error)
})
test('Renumeración opcional y formatos de salida personalizados', () => {
  assert.equal(Preferences.validate({}).autoNumber, true)
  const books = sampleBooks()
  const { next } = Volumes.rename(books, 0, 'Tomo 24', false, format)
  assert.deepEqual(
    next.map((b) => b.number),
    [24, 2, 3, 4],
  )
  const padded = (b, n) => Preferences.title('{manga} - Volume {numero:03}', 'Serie', n, b.chapters)
  assert.equal(
    Volumes.rename(books, 0, 'Serie - Volume 024', true, padded).next[1].title,
    'Serie - Volume 025',
  )
})
test('Ampliar el rango elimina los tomos absorbidos y conserva borradores y foco', () => {
  const books = sampleBooks()
  const all = books.flatMap((b) => b.chapters)
  books.push({ number: 5, chapters: [] })
  const before = new Map(books.map((b) => [b, { filled: b.chapters.length > 0, number: b.number }]))
  Volumes.range(all, books, 2, 0, 2)
  assert.equal(Volumes.finishEdit(before, books, 2, true), 0)
  assert.deepEqual(
    books.map((b) => b.number),
    [1, 2, 3],
  )
  assert.equal(books[0].cover, '3.jpg')
  assert.deepEqual(
    books.map((b) => b.chapters.length),
    [3, 1, 0],
  )
})
