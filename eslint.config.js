const js = require('@eslint/js')
const globals = require('globals')
module.exports = [
  js.configs.recommended,
  {
    files: ['src/shared/preferences.js', 'src/shared/volumes.js'],
    languageOptions: { globals: { I18n: 'readonly' } },
  },
  { languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  {
    files: ['src/renderer/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, api: 'readonly' } },
  },
]
