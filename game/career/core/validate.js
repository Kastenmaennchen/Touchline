import { SCHEMA } from './world.js'
import { poundsToEuros } from './util.js'

// Upgrades older saves one version at a time. Add an entry when the save format changes.
export const migrations = {}
export function migrate(w) {
  while (w.schema < SCHEMA) {
    const up = migrations[w.schema]
    if (!up) throw Error('This save uses version ' + w.schema + ' and cannot be upgraded.')
    w = up(w)
  }
  return w
}
function inEuros(x) {
  for (const k in x) {
    if (typeof x[k] === 'string') {
      if (x[k].includes('£')) x[k] = poundsToEuros(x[k])
    } else if (x[k] && typeof x[k] === 'object') inEuros(x[k])
  }
}
// Checks a file before anything is stored. Returns the career or throws a readable error.
export function validate(input) {
  if (!input || typeof input !== 'object' || input.app !== 'touchline-career') throw Error('This is not a Touchline career file.')
  let w = input.world
  if (!w || typeof w !== 'object') throw Error('The file has no career in it.')
  if (!Number.isInteger(w.schema)) throw Error('The save version is missing.')
  if (w.schema > SCHEMA) throw Error('This save was made with a newer version of Touchline.')
  w = migrate(w)
  for (const k of ['id', 'seed', 'date', 'season', 'me', 'clubs', 'players', 'comps', 'fixtures', 'inbox']) if (w[k] == null) throw Error('The save is damaged: "' + k + '" is missing.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.date) || !Array.isArray(w.fixtures) || !Array.isArray(w.inbox)) throw Error('The save is damaged: unexpected format.')
  const seen = new Set()
  for (const f of w.fixtures) {
    if (seen.has(f.id)) throw Error('The save is damaged: fixture ' + f.id + ' appears twice.')
    seen.add(f.id)
    if (!w.clubs[f.h] || !w.clubs[f.a]) throw Error('The save is damaged: a fixture refers to an unknown club.')
    if (f.s && (f.s.length !== 2 || f.s.some((x) => !Number.isInteger(x) || x < 0))) throw Error('The save is damaged: a result is not valid.')
  }
  for (const p of Object.values(w.players)) if (!Array.isArray(p.a) || p.a.length !== 28 || p.a.some((x) => !(x >= 1 && x <= 20)) || (p.club && !w.clubs[p.club])) throw Error('The save is damaged: player data is not valid.')
  if (w.me.club && !w.clubs[w.me.club]) throw Error('The save is damaged: your club is missing.')
  for (const k of ['inbox', 'market', 'scout', 'money', 'me']) if (w[k]) inEuros(w[k])
  return w
}
export const envelope = (w) => ({ app: 'touchline-career', saved: w.date, world: w })
