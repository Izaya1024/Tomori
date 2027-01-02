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

  rename(books, index, title, automatic, format) {
    const book = books[index]
    const next = books.map((b) => ({ ...b }))
    const marker = '\u0000'.repeat(4)
    const [prefix, suffix] = format(book, marker).split(marker)
    const digits =
      suffix !== undefined && title.startsWith(prefix) && title.endsWith(suffix)
        ? title.slice(prefix.length, title.length - suffix.length)
        : ''
    const match = /^(?:(?:Tomo|Volumen|Volume)\s+)?(\d+)$/i.exec(title)
    const number = Number(match?.[1] ?? (/^\d+$/.test(digits) ? digits : NaN))
    if (book.number && !Number.isNaN(number)) {
      if (number < 1 || number > 9999)
        return { error: volumeText('Usa números enteros entre 1 y 9999.') }
      for (let i = index; i < next.length; i++) {
        const b = next[i]
        if (i !== index && (!automatic || !b.number)) continue
        b.number = number + i - index
        if (i === index) b.renamed = false
        if (!b.renamed) b.title = format(b, b.number)
      }
    } else Object.assign(next[index], { title, renamed: true })
    const seen = new Set()
    for (const b of next) {
      if (!b.number) continue
      if (seen.has(b.number)) return { error: volumeText('Nombre repetido: ') + b.title }
      seen.add(b.number)
    }
    return { error: this.validate(next, true), next }
  },

  finishEdit(before, books, active, automatic) {
    const target = books[active]
    const keep = books.filter((b) => b.chapters.length || !before.get(b)?.filled)
    if (automatic && (keep.length < books.length || keep.length < before.size)) {
      const numbers = Array.from(before.values(), (v) => v.number)
      const first = numbers[0]
      if (first)
        keep.forEach((b, i) => {
          if (b.number && numbers[i]) b.number = numbers[i]
        })
    }
    books.splice(0, books.length, ...keep)
    return target ? Math.max(0, books.indexOf(target)) : -1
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
