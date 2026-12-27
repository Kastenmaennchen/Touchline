import { readFileSync } from 'node:fs'
import { newCareer, advance, userFixture, finishUserMatch } from '../core/advance.js'
import { simulate, quick } from '../core/results.js'

export const pack = JSON.parse(readFileSync(new URL('../data/england.json', import.meta.url)))
export const ARS = 'club:pl:3'
export const start = (o = {}) => newCareer({ pack, seed: 'test', club: ARS, manager: { name: 'Test Manager' }, ...o })
export function until(w, date, play = simulate) {
  while (w.date < date) {
    const r = advance(w)
    if (r.stop === 'match') {
      const f = userFixture(w)
      finishUserMatch(w, f, play(w, f))
    }
  }
  return w
}
// Moves to the user's next match in a competition without playing it.
export function toMatch(w, comp = 'eng-1') {
  for (let i = 0; i < 400; i++) {
    const r = advance(w)
    if (r.stop !== 'match') continue
    const f = userFixture(w)
    if (f.c === comp) return f
    finishUserMatch(w, f, simulate(w, f))
  }
  throw Error('No match found')
}
export const copy = (x) => JSON.parse(JSON.stringify(x))
export { quick, simulate }
