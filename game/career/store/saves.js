import { envelope, validate } from '../core/validate.js'
import { ahead } from '../core/live.js'
import { backup, catchUp, markDeleted } from './backup.js'

// Saves live in this browser's IndexedDB. Each career keeps its latest state and two older checkpoints.
const NAME = 'touchline-career'
const memory = { saves: new Map(), live: new Map() }
const state = { temporary: false }
export const isTemporary = () => state.temporary
let opening = null
function open() {
  if (opening) return opening
  opening = new Promise((resolve) => {
    const fail = () => {
      state.temporary = true
      resolve(null)
    }
    try {
      const r = indexedDB.open(NAME, 1)
      r.onupgradeneeded = () => {
        r.result.createObjectStore('saves', { keyPath: 'id' })
        r.result.createObjectStore('live', { keyPath: 'id' })
      }
      r.onsuccess = () => resolve(r.result)
      r.onerror = fail
      r.onblocked = fail
    } catch {
      fail()
    }
  })
  return opening
}
async function act(store, mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode),
      req = fn(tx.objectStore(store))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = tx.onabort = () => reject(tx.error || Error('The career could not be saved.'))
  })
}
const put = async (store, x) => ((await open()) ? act(store, 'readwrite', (s) => s.put(x)) : memory[store].set(x.id, x))
const get = async (store, id) => ((await open()) ? act(store, 'readonly', (s) => s.get(id)) : memory[store].get(id))
const all = async (store) => ((await open()) ? act(store, 'readonly', (s) => s.getAll()) : [...memory[store].values()])
const del = async (store, id) => ((await open()) ? act(store, 'readwrite', (s) => s.delete(id)) : memory[store].delete(id))

async function squeeze(text) {
  if (typeof CompressionStream === 'undefined') return text
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
}
async function expand(data) {
  if (typeof data === 'string') return data
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
}
function summary(w) {
  const c = w.clubs[w.me.club || w.me.nation]
  return { name: w.me.name, club: c?.id || null, clubName: c?.name || 'Between jobs', crest: c?.crest || null, abbr: c?.abbr || '—', colors: c?.colors || null, date: w.date, season: w.season }
}
// Writes run one at a time. If several are waiting, only the newest state is written.
let queue = Promise.resolve(),
  wanted = null
export function save(w, { checkpoint = false } = {}) {
  const job = { id: w.id, text: JSON.stringify(w), info: summary(w), checkpoint: checkpoint || !!(wanted && wanted.id === w.id && wanted.checkpoint) }
  wanted = job
  const next = queue.then(() => write(job))
  queue = next.catch(() => {})
  return next
}
async function write(job) {
  if (wanted !== job) return
  wanted = null
  const data = await squeeze(job.text)
  if (job.checkpoint) {
    const old = await get('saves', job.id)
    if (old && old.info.date !== job.info.date) {
      const second = await get('saves', job.id + '#1')
      if (second) await put('saves', { ...second, id: job.id + '#2' })
      await put('saves', { ...old, id: job.id + '#1' })
    }
  }
  const row = { id: job.id, info: job.info, data, at: Date.now() }
  await put('saves', row)
  backup(row)
}
// Keeps the career exactly as it is now as the newest checkpoint, for example before a large change.
export async function keepPoint(w) {
  const row = { info: summary(w), data: await squeeze(JSON.stringify(w)), at: Date.now() },
    old = await get('saves', w.id + '#1')
  if (old) await put('saves', { ...old, id: w.id + '#2' })
  await put('saves', { id: w.id + '#1', ...row })
}
export async function list() {
  const rows = await all('saves')
  return rows
    .filter((x) => !x.id.includes('#'))
    .sort((a, b) => b.at - a.at)
    .map((x) => ({ id: x.id, ...x.info, at: x.at, points: rows.filter((y) => y.id.startsWith(x.id + '#')).map((y) => ({ id: y.id, date: y.info.date, at: y.at })) }))
}
// A damaged save is reported and left in place. It is never replaced or reset here.
export async function load(id) {
  const x = await get('saves', id)
  if (!x) throw Error('That career could not be found.')
  const w = validate({ app: 'touchline-career', world: JSON.parse(await expand(x.data)) })
  const live = id.includes('#') ? null : await get('live', id)
  if (ahead(live, w.live)) w.live = { id: live.fixture, input: live.input, log: live.log, at: live.at }
  return w
}
// The match position is small, so it can be stored often without rewriting the whole career.
export const saveLive = (w) => (w.live ? put('live', { id: w.id, fixture: w.live.id, input: w.live.input, log: w.live.log, at: w.live.at }) : Promise.resolve())
// Brings the backup files up to date with this browser and lists them. Gives null where there are none.
export const syncBackups = async () => catchUp((await all('saves')).filter((x) => !x.id.includes('#')))
export async function remove(id) {
  for (const x of [id, id + '#1', id + '#2']) await del('saves', x)
  await del('live', id)
  await markDeleted(id)
}
export const toFile = (w) => JSON.stringify(envelope(w))
// Reads a picked file. Backup files are compressed, exported ones are plain text.
export async function textOf(file) {
  const data = await file.arrayBuffer(),
    [a, b] = new Uint8Array(data)
  if (a !== 0x1f || b !== 0x8b) return file.text()
  return expand(data).catch(() => {
    throw Error('This file could not be read.')
  })
}
export function fromFile(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw Error('This file could not be read.')
  }
  return validate(data)
}
