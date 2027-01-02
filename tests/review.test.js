const { test } = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const source = fs.readFileSync(require.resolve('../src/renderer/review.js'), 'utf8')

for (const action of ['keep', 'remove']) {
  test('La última decisión de créditos guarda y cierra con ' + action, async () => {
    let focused = false
    const controls = {
      close: {
        focus() {
          focused = true
        },
      },
    }
    const saved = []
    let closed = false
    const context = vm.createContext({
      $: (id) => (controls[id] ??= {}),
      dialog: {
        close() {
          closed = true
        },
      },
      groups: [
        { pending: true, items: [{ file: 'a', key: 'a' }] },
        { pending: true, items: [{ file: 'b', key: 'b' }] },
        { pending: false, items: [{ file: 'c' }] },
      ],
      books: [],
      skip: new Set(),
      config: { memory: true },
      api: { remember: async (changes) => saved.push(changes) },
      draw() {},
    })
    vm.runInContext(source + '\nrenderGroup=()=>{};dialog.showModal=()=>{};openReview()', context)
    assert.ok(focused)
    controls[action].click = controls[action].onclick
    context.dialog.onkeydown({
      key: action === 'keep' ? 'ArrowLeft' : 'ArrowRight',
      preventDefault() {},
    })

    assert.equal(closed, false)
    await controls[action].onclick()
    assert.equal(closed, true)
    assert.equal(saved.length, 1)
    assert.equal(saved[0].b, action === 'remove')
    assert.equal(context.skip.size, action === 'remove' ? 2 : 0)
    assert.ok(context.groups.every((g) => !g.pending))
  })
}

test('La revisión de créditos vuelve al resumen y recalcula antes de pedir destino', async () => {
  const events = []
  const job = { groups: [{}] }
  const dialog = new EventTarget()
  const context = vm.createContext({
    dialog,
    $: () => ({ showModal() {} }),
    api: {
      progress() {},
      space() {
        events.push('espacio')
        return 1000
      },
      chooseRoot() {
        events.push('destino')
        return 'out'
      },
    },
    exporting: false,
    preferences: {},
    updateTotals() {},
    I18n: { text: (s) => s },
    analyzeNext() {},
    activate: (j) => assert.equal(j, job),
    openReview() {
      queueMicrotask(() => dialog.dispatchEvent(new Event('close')))
    },
    notifyProblem: assert.fail,
    events,
    job,
  })
  vm.runInContext(fs.readFileSync(require.resolve('../src/renderer/export.js'), 'utf8'), context)
  await vm.runInContext(
    `
showStep=allowCancel=()=>{}
checkTasks=(selection)=>{events.push('calcular');return [{j:selection[0],errors:[],warnings:[],estimates:[]}]}
executeTasks=()=>events.push('exportar')
summary=()=>{}
reviewTasks=()=>{events.push('revisar');return events.length===2?{credits:job}:true}
exportJobs([job],false)
`,
    context,
  )
  assert.deepEqual(events, [
    'calcular',
    'revisar',
    'calcular',
    'revisar',
    'destino',
    'espacio',
    'exportar',
  ])
})
test('El aviso identifica el capítulo ausente o el intervalo y respeta las preferencias', () => {
  const ctx = vm.createContext({
    $: () => ({}),
    window: { addEventListener() {} },
    api: { analysis() {} },
    I18n: { text: (s) => s },
  })
  vm.runInContext(fs.readFileSync(require.resolve('../src/renderer/session.js'), 'utf8'), ctx)
  const series = { chapters: ['151', '151.5', '153', '157'].map((n) => ({ n })), ignored: [] }
  assert.deepEqual(
    Array.from(ctx.seriesNotes(series, { gaps: true }), (n) => n.text),
    ['Falta el capítulo 152', 'Faltan los capítulos 154–156'],
  )
  assert.equal(ctx.seriesNotes(series, { gaps: false }).length, 0)
})
