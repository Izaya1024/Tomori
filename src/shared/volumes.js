const volumeText = (s) => (typeof module !== 'undefined' ? require('./i18n') : I18n).text(s)
const Volumes = {
  create(chapters, mode, size, first, name) {
    if (mode === 2) return [{ title: name, chapters: [...chapters] }]
    if (mode === 3) return [{ title: 'Tomo ' + first, chapters: [] }]
    const step = mode === 1 ? 1 : size
    if (!Number.isInteger(step) || step < 1) throw Error(volumeText('Cantidad no válida'))
    const books = []
    for (let i = 0; i < chapters.length; i += step) {
      const title = mode === 1 ? 'Capítulo ' + chapters[i].n : 'Tomo ' + (first + books.length)
      books.push({ title, chapters: chapters.slice(i, i + step) })
    }
    return books
  },

  free(all, books) {
    const assigned = new Set(books.flatMap((book) => book.chapters))
    return all.filter((chapter) => !assigned.has(chapter))
  },

  move(all, books, chapters, target) {
    const moved = new Set(chapters)
    for (const book of books) book.chapters = book.chapters.filter((c) => !moved.has(c))
    if (target) {
      const members = new Set([...target.chapters, ...chapters])
      target.chapters = all.filter((c) => members.has(c))
    }
  },

  range(all, books, index, start, end) {
    if (start < 0 || start > end || end >= all.length)
      throw Error(volumeText('Intervalo no válido'))
    const book = books[index]
    const previous = books[index - 1]
    const next = books[index + 1]
    const left = book.chapters.filter((c) => all.indexOf(c) < start)
    const right = book.chapters.filter((c) => all.indexOf(c) > end)
    this.move(all, books, left, previous)
    this.move(all, books, right, next)
    this.move(all, books, all.slice(start, end + 1), book)
  },

  validate(books, namesOnly = false) {
    const titles = new Set()
    const assigned = new Set()
    for (const { title, chapters } of books) {
      if (
        !title ||
        title.length > 120 ||
        /[<>:"/\\|?*\p{Cc}]|[ .]$/u.test(title) ||
        /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)|^papelera(?: créditos)?$/i.test(title)
      ) {
        return volumeText('Nombre de tomo no válido: ') + title
      }
      const key = title.toLowerCase()
      if (titles.has(key)) return volumeText('Nombre repetido: ') + title
      titles.add(key)
      if (namesOnly) continue
      if (!chapters.length) return title + volumeText(' está vacío.')
      for (const chapter of chapters) {
        if (!/^\d+(?:\.\d+)?$/.test(chapter.n)) return volumeText('Número de capítulo no válido.')
        if (assigned.has(chapter.n)) return volumeText('Capítulo repetido: ') + chapter.n
        assigned.add(chapter.n)
      }
    }
    return books.length ? '' : volumeText('Añade un tomo para exportar.')
  },
}
if (typeof module !== 'undefined') module.exports = Volumes
