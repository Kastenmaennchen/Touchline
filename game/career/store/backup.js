// The game on your own computer ("npm run dev") also keeps every career as a file. See backups.mjs.
// The built game has no server for this, so there every function here does nothing.
const HERE = import.meta.env.DEV
const state = { at: null, error: '', folder: '' },
  watchers = new Set()
export const backupState = () => state
export function onBackup(fn) {
  watchers.add(fn)
  return () => watchers.delete(fn)
}
function tell(x) {
  Object.assign(state, x)
  for (const fn of watchers) fn(state)
}
async function call(path = '', options = {}) {
  let r
  try {
    r = await fetch('/__backups' + path, { ...options, headers: { 'x-touchline': '1', ...options.headers } })
  } catch {
    throw Error('the local game server is not running')
  }
  if (r.status === 403) return null
  const text = await r.text()
  if (r.ok) return text
  let why
  try {
    why = JSON.parse(text).error
  } catch {}
  throw Error(why || 'the local game server answered with an error')
}
async function backups() {
  const text = await call()
  if (!text) return null
  const { folder, careers } = JSON.parse(text)
  state.folder = folder
  return careers
}
async function send({ id, info, data, at }) {
  try {
    const done = await call('/' + id, { method: 'PUT', body: data, headers: { 'x-touchline-career': encodeURIComponent(JSON.stringify({ at, info })) } })
    if (done) tell({ at, error: '' })
  } catch (e) {
    console.error('Backup:', e.message)
    tell({ error: e.message })
  }
}
// Files are written one at a time. If several states of a career are waiting, only the newest is written.
const waiting = new Map()
let busy = false
export async function backup(row) {
  if (!HERE) return
  waiting.set(row.id, row)
  if (busy) return
  busy = true
  while (waiting.size) {
    const [id, next] = waiting.entries().next().value
    waiting.delete(id)
    await send(next)
  }
  busy = false
}
// Writes the careers in this browser that are newer than their files, for example from before there were backups.
// Gives all careers with backup files, newest first, or null where there are no backups.
export async function catchUp(rows) {
  if (!HERE) return null
  try {
    const kept = await backups()
    if (!kept) return null
    tell({ error: '' })
    const due = rows.filter((r) => !(kept.find((k) => k.id === r.id)?.files[0].at >= r.at))
    for (const r of due) await send(r)
    return due.length ? await backups() : kept
  } catch (e) {
    console.error('Backup:', e.message)
    tell({ error: e.message })
    return null
  }
}
export const readBackup = async (id, file) => {
  const text = await call('/' + id + '/' + encodeURIComponent(file))
  if (!text) throw Error('The backup file could not be read.')
  return text
}
// The files of a deleted career stay, marked as deleted.
export const markDeleted = (id) => (HERE ? call('/' + id, { method: 'DELETE' }).catch((e) => console.error('Backup:', e.message)) : Promise.resolve())
