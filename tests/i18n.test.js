const { test } = require('node:test')
const assert = require('node:assert/strict')
const I18n = require('../src/shared/i18n')
const prefs = require('../src/shared/preferences')

test('Ambos idiomas tienen textos, claves y marcadores equivalentes', () => {
  const { es, en } = I18n.dictionaries
  assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort())
  const tokens = (value) => (value.match(/\{[^}]+\}/g) || []).sort()
  for (const key of Object.keys(es)) {
    assert.ok(es[key].trim() && en[key].trim(), key)
    assert.deepEqual(tokens(es[key]), tokens(en[key]), key)
    assert.equal(I18n.text(es[key], 'en'), en[key], key)
  }
  assert.equal(I18n.text('Texto sin traducción', 'en'), 'Texto sin traducción')
  assert.equal(I18n.text(' Capítulo ', 'en'), ' Chapter ')
})
test('El idioma de salida es independiente y compatible con perfiles anteriores', () => {
  const old = prefs.validate({ size: 3 })
  assert.equal(old.language, 'es')
  assert.equal(old.nameLanguage, 'auto')
  assert.equal(I18n.names({ ...old, language: 'en' }), 'en')
  assert.equal(I18n.names({ ...old, language: 'en', nameLanguage: 'es' }), 'es')
  assert.equal(I18n.pattern('Tomo {numero:02}', { nameLanguage: 'en' }), 'Volume {numero:02}')
  assert.throws(() => prefs.validate({ language: 'other' }))
  assert.throws(() => prefs.validate({ nameLanguage: 'other' }))
})
