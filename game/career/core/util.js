export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const sum = (list, f = (x) => x) => list.reduce((a, x) => a + f(x), 0)
export const avg = (list, f) => (list.length ? sum(list, f) / list.length : 0)
export const by = (f, dir = 1) => (a, b) => (f(a) < f(b) ? -dir : f(a) > f(b) ? dir : 0)
// Calendar dates are plain ISO days. Arithmetic runs in UTC so daylight saving never shifts a day.
const DAY = 86400000
export const toMs = (d) => Date.parse(d + 'T00:00:00Z')
export const addDays = (d, n) => new Date(toMs(d) + n * DAY).toISOString().slice(0, 10)
export const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY)
export const weekday = (d) => (new Date(toMs(d)).getUTCDay() + 6) % 7 // Monday is 0
export const yearOf = (d) => +d.slice(0, 4)
export const monthOf = (d) => +d.slice(5, 7)
export const ageOn = (born, d) => {
  let a = yearOf(d) - yearOf(born)
  if (d.slice(5) < born.slice(5)) a--
  return a
}
export const nextWeekday = (d, day) => addDays(d, (day - weekday(d) + 7) % 7)
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const W = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const dayText = (d, year = false) => +d.slice(8) + ' ' + M[monthOf(d) - 1] + (year ? ' ' + d.slice(0, 4) : '')
export const longDay = (d) => W[weekday(d)] + ', ' + dayText(d, true)
export const seasonText = (y) => y + '/' + String(y + 1).slice(2)
// Amounts are stored in pounds, the currency of the estimates behind them, and shown in euros at this fixed rate.
export const EURO = 1.15
export function money(v, digits = 1) {
  const s = v < 0 ? '-€' : '€',
    a = Math.abs(v) * EURO
  if (a >= 999.5e6) return s + (a / 1e9).toFixed(2) + 'bn'
  if (a >= 999.5e3) return s + (a / 1e6).toFixed(a >= 1e8 ? 0 : digits).replace(/\.0$/, '') + 'm'
  if (a >= 999.5) return s + Math.round(a / 1e3) + 'k'
  return s + Math.round(a)
}
// An amount for a field in millions of euros, rounded up so that it is never below what was asked.
export const millions = (v) => Math.ceil((v * EURO) / 1e5 - 1e-6) / 10
// Euros typed by the manager, as a stored amount. Typing an amount the way it is shown means exactly that amount.
export function fromEuros(typed, ...shown) {
  const v = typed / EURO
  return Math.round(shown.find((x) => money(x) === money(v)) ?? v)
}
// Messages saved before the change to euros still name pounds.
const UNIT = { bn: 1e9, m: 1e6, k: 1e3 }
export const poundsToEuros = (text) => text.replace(/£(\d+(?:\.\d+)?)(bn|m|k)?/g, (_, n, unit) => money(n * (UNIT[unit] || 1)))
export const ordinal = (n) => {
  const t = n % 100
  return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th')
}
// "the Premier League", but "La Liga"
export const withThe = (name) => (/^(La Liga|Serie A|Ligue 1)$/.test(name) ? '' : 'the ') + name
export const signed = (n) => (n > 0 ? '+' : '') + n
export const plural = (n, word, many = word + 's') => n + ' ' + (n === 1 ? word : many)
