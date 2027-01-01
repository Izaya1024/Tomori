const fs = require('node:fs')
const path = require('node:path')
const { scan } = require('./core')

function discover(paths) {
  const found = new Map()
  const errors = []
  function visit(input, descend) {
    try {
      const dir = fs.realpathSync.native(input)
      if (!fs.statSync(dir).isDirectory() || found.has(dir)) return
      try {
        found.set(dir, { ...scan(dir), dir })
      } catch (error) {
        if (error.code !== 'NO_CHAPTERS') throw error
        if (descend) {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.isDirectory()) visit(path.join(dir, entry.name), false)
          }
        }
      }
    } catch (error) {
      errors.push(path.basename(input) + ' · ' + error.message)
    }
  }
  paths.forEach((input) => visit(input, true))
  return { items: [...found.values()].map((series) => ({ series })), errors }
}
module.exports = { discover }
