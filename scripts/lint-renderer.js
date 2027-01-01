const fs = require('node:fs')
const path = require('node:path')
const { ESLint } = require('eslint')

// Los scripts clásicos comparten el ámbito de la página. Conservamos el orden y las líneas originales.
async function lintRenderer() {
  const dir = path.resolve(__dirname, '../src/renderer')
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
  const sources = []
  let code = ''
  let line = 1
  for (const [, name] of html.matchAll(/<script\s+src="([^"]+)"/g)) {
    const text = fs.readFileSync(path.join(dir, name), 'utf8')
    sources.push({ name, line })
    code += text + '\n'
    line += text.split('\n').length
  }
  if (!sources.length) throw Error('No se encontraron los scripts de la interfaz.')
  const [result] = await new ESLint().lintText(code, { filePath: path.join(dir, 'app.js') })
  for (const message of result.messages) {
    const source = sources.findLast((s) => s.line <= message.line)
    console.error(
      source.name + ':' + (message.line - source.line + 1) + ':' + message.column,
      message.message,
      message.ruleId,
    )
  }
  if (result.errorCount) process.exitCode = 1
}
lintRenderer().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
