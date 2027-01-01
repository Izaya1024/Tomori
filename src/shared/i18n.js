const I18n = (() => {
  let language = 'es'
  let catalog = new Map()
  function install({ es, en }) {
    catalog = new Map(Object.entries(es).map(([key, value]) => [value, en[key] || value]))
  }
  function use(value) {
    language = value === 'en' ? 'en' : 'es'
  }
  function text(value, lang = language) {
    if (lang !== 'en' || typeof value !== 'string') return value
    const key = value.trim().replace(/\s+/g, ' ')
    const translated = catalog.get(key)
    return translated ? value.replace(value.trim(), () => translated) : value
  }
  function names(settings) {
    return settings.nameLanguage === 'auto' || !settings.nameLanguage
      ? settings.language || 'es'
      : settings.nameLanguage
  }
  function pattern(value, settings) {
    const lang = names(settings)
    if (lang !== 'en') return value
    return value.replace(/^((?:\{manga\} - )?)(Tomo|Volumen) (?=\{numero)/, '$1Volume ')
  }
  return {
    install,
    use,
    text,
    names,
    pattern,
    get language() {
      return language
    },
    get locale() {
      return language === 'en' ? 'en-US' : 'es-CL'
    },
  }
})()
if (typeof module !== 'undefined') {
  I18n.dictionaries = { es: require('../locales/es.json'), en: require('../locales/en.json') }
  I18n.install(I18n.dictionaries)
  module.exports = I18n
}
