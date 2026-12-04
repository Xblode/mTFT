export function formatPercent(value: unknown) {
  const number = Number(value)
  return Number.isFinite(number) ? (number * 100).toFixed(1) + ' %' : '—'
}
export function formatAverage(value: unknown) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number.toFixed(2) : '—'
}
export function displayTftId(value: string) {
  return value.replace(/^DA_/i, '').replace(/^TFT(?:Set)?\d*_?/i, '').replace(/\d+/g, ' ').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()
}
