const preferenceText = (s) => (typeof module !== 'undefined' ? require('./i18n') : I18n).text(s)
const Preferences = (() => {
  const formats = [
    'Tomo {numero}',
    'Tomo {numero:02}',
    'Tomo {numero:03}',
    'Volumen {numero}',
    '{manga} - Tomo {numero}',
    '{manga} - Tomo {numero:02}',
  ]
  const defaults = Object.freeze({
    language: 'es',
    nameLanguage: 'auto',
    alwaysReview: false,
    fullCheck: true,
    autoAnalyze: true,
    continueErrors: true,
    size: 10,
    first: 1,
    autoNumber: true,
    mode: 0,
    pattern: formats[0],
    gaps: true,
    unassigned: true,
    windowSize: true,
    position: true,
    lastFolder: true,
    sidebar: true,
    autoOpenOutput: false,
    notify: true,
    confirmClose: true,
    credits: true,
    memory: true,
    tolerance: 8,
    dedup: true,
    replace: true,
    interiors: true,
    trash: true,
    format: 'CBZ',
    quality: 94,
    folders: false,
    destination: 'ask',
    directory: '',
    conflict: 'ask',
  })
  function title(pattern, manga, number, chapters) {
    const tokens = { manga, inicio: chapters[0]?.n ?? '…', fin: chapters.at(-1)?.n ?? '…' }
    return pattern.replace(/\{(manga|inicio|fin|numero(?::0([1-4]))?)\}/g, (_, key, width) =>
      key.startsWith('numero') ? String(number).padStart(Number(width) || 1, '0') : tokens[key],
    )
  }
  function validate(input) {
    const p = {}
    for (const [key, value] of Object.entries(defaults)) {
      p[key] = input?.[key] ?? value
      if (typeof p[key] !== typeof value)
        throw Error(preferenceText('Preferencia no válida: ') + key)
    }
    for (const [key, min, max] of [
      ['size', 1, 9999],
      ['first', 1, 9999],
      ['quality', 1, 100],
      ['tolerance', 0, 64],
      ['mode', 0, 3],
    ]) {
      if (!Number.isInteger(p[key]) || p[key] < min || p[key] > max)
        throw Error(preferenceText('Revisa los valores numéricos.'))
    }
    if (
      !['es', 'en'].includes(p.language) ||
      !['auto', 'es', 'en'].includes(p.nameLanguage) ||
      !['CBZ', 'CBR'].includes(p.format) ||
      !['ask', 'last', 'fixed'].includes(p.destination) ||
      !['ask', 'copy', 'replace'].includes(p.conflict)
    )
      throw Error(preferenceText('Opción de exportación no válida.'))
    if (p.destination === 'fixed' && !p.directory)
      throw Error(preferenceText('Elige la carpeta de destino.'))
    const name = title(p.pattern, 'Manga', 1, [{ n: '1' }, { n: '10' }])
    if (
      !/\{numero(?::0[1-4])?\}/.test(p.pattern) ||
      /[{}<>:"/\\|?*\p{Cc}]|[ .]$/u.test(name) ||
      name.length > 120
    )
      throw Error(
        preferenceText(
          'Incluye {numero} o {numero:02} y usa solo marcadores y caracteres válidos.',
        ),
      )
    return p
  }
  return { defaults, formats, title, validate }
})()
if (typeof module !== 'undefined') module.exports = Preferences
