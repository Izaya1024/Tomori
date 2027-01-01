const fs = require('node:fs')
const path = require('node:path')
const { marked } = require('marked')
const yaml = require('yaml')

const root = path.resolve(__dirname, '..')
const forms = '.github/ISSUE_TEMPLATE/'
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const linksByFile = new Map()
const diagrams = new Map()
const errors = []
const files = [
  'README.md',
  'README.en.md',
  'CHANGELOG.md',
  ...fs
    .readdirSync(path.join(root, 'docs'), { recursive: true })
    .filter((p) => p.endsWith('.md'))
    .map((p) => 'docs/' + p.replaceAll('\\', '/')),
]

function checkLink(file, href) {
  if (/^(?:https?:|mailto:)/i.test(href)) return
  const local = decodeURIComponent(href.split(/[?#]/)[0])
  if (!local) return
  const dest = path.resolve(root, path.dirname(file), local)
  if (!dest.startsWith(root + path.sep) || !fs.existsSync(dest))
    errors.push(file + ' · Enlace local no válido: ' + href)
}

for (const file of files) {
  const text = read(file)
  const links = new Set()
  linksByFile.set(file, links)
  let count = 0
  if (/\\n\\n/.test(text)) errors.push(file + ' · Saltos de línea literales')
  if (/(?:[A-Za-z]:[\\/]Users[\\/]|\/(?:Users|home)\/[^/\s]+\/|file:\/\/\/)/i.test(text))
    errors.push(file + ' · Posible ruta personal')
  if ((text.match(/^ *\x60{3,}/gm) || []).length % 2)
    errors.push(file + ' · Bloque de código sin cerrar')
  marked.walkTokens(marked.lexer(text), (token) => {
    if (token.type === 'image' || token.type === 'link') links.add(token.href)
    if (token.type === 'html') {
      for (const m of token.text.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) links.add(m[1])
    }
    if (token.type === 'code' && token.lang === 'mermaid') {
      count++
      if (!/^(?:flowchart\s+\w+|sequenceDiagram|stateDiagram-v2)\s*\n[\s\S]*--?>/.test(token.text))
        errors.push(file + ' · Revisar estructura del diagrama ' + count)
    }
  })
  diagrams.set(file, count)
  for (const link of links) checkLink(file, link)
}

function expectLink(file, link) {
  if (!linksByFile.get(file)?.has(link)) errors.push(file + ' · Falta enlace a ' + link)
}
for (const [es, en] of [
  ['README.md', 'README.en.md'],
  ['docs/arquitectura.md', 'docs/architecture.md'],
  ['docs/adr/README.md', 'docs/adr/README.en.md'],
]) {
  expectLink(es, path.basename(en))
  expectLink(en, path.basename(es))
}
if (
  !diagrams.get('docs/arquitectura.md') ||
  diagrams.get('docs/arquitectura.md') !== diagrams.get('docs/architecture.md')
)
  errors.push('Revisar diagramas en ambos idiomas')
for (const file of files.filter((f) => /^docs\/adr\/\d+-.+\.md$/.test(f))) {
  const id = path.basename(file).split('-')[0]
  const en = files.find((f) => f.startsWith('docs/adr/en/' + id + '-'))
  if (!en) errors.push(file + ' · Falta traducción')
  else {
    expectLink(file, 'en/' + path.basename(en))
    expectLink(en, '../' + path.basename(file))
  }
}
for (const [file, templates] of [
  ['README.md', ['01-error.yml', '02-mejora.yml']],
  ['README.en.md', ['03-bug.yml', '04-feature.yml']],
]) {
  for (const template of templates) {
    expectLink(file, 'https://github.com/Izaya1024/Tomori/issues/new?template=' + template)
    const form = yaml.parse(read(forms + template))
    if (!form.name || !form.description || !form.body?.length)
      errors.push(template + ' · Formulario incompleto')
  }
}
const config = yaml.parse(read(forms + 'config.yml'))
if (config.blank_issues_enabled !== false || !config.contact_links?.length)
  errors.push('Revisar el selector de issues')
if (errors.length) throw Error(errors.join('\n'))
console.log(files.length + ' documentos verificados, incluidos los enlaces locales y formularios.')
