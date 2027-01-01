function coverPlan(books, candidates, credits, enabled) {
  const groups = []
  const trash = new Map()
  for (const book of books) {
    const files = new Set(book.chapters.flatMap((c) => c.pages))
    const imported = book.cover && !files.has(book.cover)
    for (const group of candidates) {
      const items = group.filter((item) => files.has(item.file) && !credits.has(item.file))
      if (items.length < 2) continue
      const covers = items.every((item) => item.cover)
      const identical = items.every((item) => item.hash === items[0].hash)
      const category = covers ? 'Portadas repetidas' : 'Páginas duplicadas'
      const counts = new Map()
      for (const item of items) counts.set(item.hash, (counts.get(item.hash) || 0) + 1)
      const automatic = covers && enabled && counts.size < items.length
      const replace = imported && book.replace !== false
      const best = items.reduce((a, b) => (a.width * a.height >= b.width * b.height ? a : b))
      const keep = items.find((item) => item.file === book.cover) || best
      const discarded = []
      const representatives = new Map()
      for (const item of items) {
        if (!representatives.has(item.hash) || item.file === book.cover)
          representatives.set(item.hash, item)
      }
      for (const item of items) {
        const repeated = counts.get(item.hash) > 1
        const defaultDecision =
          automatic && repeated && (replace || item !== representatives.get(item.hash))
        const decision = book.decisions?.[item.file] ?? defaultDecision
        if (decision && item.file !== book.cover) discarded.push(item)
      }
      // Al mover capítulos entre tomos, no heredar una exclusión total por accidente.
      if (discarded.length === items.length && !replace && !book.allowAll?.includes(keep.hash)) {
        discarded.splice(discarded.indexOf(keep), 1)
      }
      for (const item of discarded) trash.set(item.file, category)
      groups.push({ book, items, covers, identical, best, automatic, discarded })
    }
  }
  return { groups, trash }
}
if (typeof module !== 'undefined') module.exports = coverPlan
