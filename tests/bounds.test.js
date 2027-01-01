const test = require('node:test')
const assert = require('node:assert/strict')
const { windowBounds } = require('../src/main/bounds')
const primary = { workArea: { x: 0, y: 0, width: 1366, height: 720 } }
const second = { workArea: { x: -1280, y: 0, width: 1280, height: 640 } }
const prefs = { position: true, windowSize: true }

test('La ventana inicial cabe sobre la barra de tareas', () => {
  assert.equal(windowBounds({}, prefs, [primary], primary).height, 720)
})
test('La posición guardada se ajusta al área del segundo monitor', () => {
  const layout = { width: 1050, height: 900, x: -200, y: 300 }
  assert.deepEqual(windowBounds(layout, prefs, [primary, second], primary), {
    x: -1050,
    y: 0,
    width: 1050,
    height: 640,
    minWidth: 930,
    minHeight: 640,
  })
  assert.equal(windowBounds(layout, prefs, [primary], primary).x, undefined)
})
