function windowBounds(layout, prefs, displays, primary) {
  const saved = prefs.position && Number.isInteger(layout.x) && Number.isInteger(layout.y)
  const monitor =
    saved &&
    displays.find(
      ({ workArea: r }) =>
        layout.x >= r.x && layout.x < r.x + r.width && layout.y >= r.y && layout.y < r.y + r.height,
    )
  const area = (monitor || primary).workArea
  const size = prefs.windowSize && Number.isInteger(layout.width) && Number.isInteger(layout.height)
  const width = Math.min(area.width, Math.max(930, size ? layout.width : 1300))
  const height = Math.min(area.height, Math.max(680, size ? layout.height : 840))
  const bounds = {
    width,
    height,
    minWidth: Math.min(area.width, 930),
    minHeight: Math.min(area.height, 680),
  }
  if (monitor) {
    bounds.x = Math.min(layout.x, area.x + area.width - width)
    bounds.y = Math.min(layout.y, area.y + area.height - height)
  }
  return bounds
}
module.exports = { windowBounds }
