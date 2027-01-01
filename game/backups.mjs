// Keeps every career as a file next to the game, in case a browser loses its storage.
// This runs inside "npm run dev" only. The built game has no server and saves in the browser alone.
// Each file is an ordinary career file, compressed: "Import a file" in the main menu reads it too.
import { mkdir, open, readFile, readdir, rename, rm } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { constants, gunzip, gunzipSync, gzip } from 'node:zlib'

export const KEEP = 10
const LIMIT = 80e6,
  END = '.json.gz',
  FOLDER = /^(Deleted_)?([^_]+)_([A-Za-z0-9-]{1,120})$/
const pad = (n) => String(n).padStart(2, '0'),
  dayOf = (at) => ((d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()))(new Date(at))

// The first line describes the career, so a list does not have to read whole files.
async function head(path) {
  const file = await open(path)
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(8192), 0, 8192, 0),
      text = gunzipSync(buffer.subarray(0, bytesRead), { finishFlush: constants.Z_SYNC_FLUSH }).toString(),
      line = JSON.parse(text.slice(0, text.indexOf('\n')).replace(/,$/, '') + '}')
    return line.info && line.at ? { at: line.at, info: line.info } : null
  } catch {
    return null
  } finally {
    await file.close()
  }
}

export function keeper(dir) {
  async function folders() {
    const names = await readdir(dir).catch((e) => {
      if (e.code === 'ENOENT') return []
      throw e
    })
    return names.flatMap((folder) => {
      const m = FOLDER.exec(folder)
      return m ? [{ folder, deleted: !!m[1], name: m[2], id: m[3] }] : []
    })
  }
  const find = async (id) => (await folders()).find((x) => x.id === id)
  // Newest first. Files that cannot be read are left alone and not listed.
  async function files(folder) {
    const rows = []
    for (const file of await readdir(join(dir, folder))) {
      const h = file.endsWith(END) && (await head(join(dir, folder, file)))
      if (h) rows.push({ file, ...h })
    }
    return rows.sort((a, b) => b.at - a.at)
  }
  async function list() {
    const rows = []
    for (const { id, folder, deleted } of await folders()) {
      const own = await files(folder)
      if (own.length) rows.push({ id, deleted, keep: KEEP, files: own })
    }
    return rows.sort((a, b) => b.files[0].at - a.files[0].at)
  }
  // One file for each day the career is played. Going back to an older state starts another file, so nothing newer is lost.
  async function write(id, { at, info }, body) {
    if (!/^[A-Za-z0-9-]{1,120}$/.test(id) || !Number.isFinite(at) || !/^\d{4}-\d{2}-\d{2}$/.test(info?.date)) throw Error('The career could not be identified.')
    const world = (body[0] === 0x1f && body[1] === 0x8b ? await promisify(gunzip)(body) : body).toString()
    if (!world.startsWith('{') || !world.endsWith('}')) throw Error('The career arrived incomplete.')
    const data = await promisify(gzip)(JSON.stringify({ app: 'touchline-career', saved: info.date, at, info }).slice(0, -1) + ',\n"world":' + world + '}')
    let own = await find(id)
    if (!own) {
      own = { folder: (String(info.name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'Manager') + '_' + id }
      await mkdir(join(dir, own.folder), { recursive: true })
    } else if (own.deleted) {
      // Played again, for example after it was brought back
      const folder = own.folder.replace('Deleted_', '')
      await rename(join(dir, own.folder), join(dir, folder))
      own = { folder }
    }
    const at0 = join(dir, own.folder),
      before = await files(own.folder),
      last = before[0],
      replaces = last && dayOf(last.at) === dayOf(at) && last.info.date <= info.date ? last.file : null,
      taken = new Set((await readdir(at0)).filter((f) => f !== replaces)),
      base = 'saved-' + dayOf(at) + '_game-' + info.date
    let file = base + END
    for (let n = 2; taken.has(file); n++) file = base + '_' + n + END
    // Written beside the old file first, so a crash never leaves half a backup.
    const draft = join(at0, '.writing'),
      f = await open(draft, 'w')
    try {
      await f.writeFile(data)
      await f.sync()
    } finally {
      await f.close()
    }
    await rename(draft, join(at0, file))
    if (replaces && replaces !== file) await rm(join(at0, replaces))
    for (const old of before.filter((x) => x.file !== replaces && x.file !== file).slice(KEEP - 1)) await rm(join(at0, old.file))
    return { at, file }
  }
  async function read(id, file) {
    const own = await find(id)
    if (!own || !(await readdir(join(dir, own.folder))).includes(file)) throw Error('That backup file could not be found.')
    return (await promisify(gunzip)(await readFile(join(dir, own.folder, file)))).toString()
  }
  // Deleting a career in the game keeps its files. They are only marked.
  async function mark(id) {
    const own = await find(id)
    if (own && !own.deleted) await rename(join(dir, own.folder), join(dir, 'Deleted_' + own.folder))
  }
  // Requests are handled one at a time.
  let queue = Promise.resolve()
  const inTurn = (fn) => (...args) => {
    const next = queue.then(() => fn(...args))
    queue = next.catch(() => {})
    return next
  }
  return { list: inTurn(list), write: inTurn(write), read: inTurn(read), mark: inTurn(mark) }
}

// Only the game itself, opened on this computer, may use the files. Other websites and other devices are refused.
export function allowed(req) {
  let host = ''
  try {
    host = new URL('http://' + req.headers.host).hostname
  } catch {}
  const local = host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]',
    site = req.headers['sec-fetch-site']
  return local && req.headers['x-touchline'] === '1' && (!site || site === 'same-origin')
}
async function bodyOf(req) {
  const parts = []
  let size = 0
  for await (const part of req) {
    size += part.length
    if (size > LIMIT) throw Error('The career is too large.')
    parts.push(part)
  }
  return Buffer.concat(parts)
}
export function handler(dir, label = dir) {
  const files = keeper(dir)
  return async (req, res) => {
    const send = (code, data) => {
      res.statusCode = code
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      res.end(typeof data === 'string' ? data : JSON.stringify(data))
    }
    if (!allowed(req)) return send(403, { error: 'Backups are only available to the game on this computer.' })
    try {
      const [id, file] = req.url.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent)
      if (req.method === 'GET' && !id) return send(200, { folder: label, careers: await files.list() })
      if (req.method === 'GET' && file) return send(200, await files.read(id, file))
      if (req.method === 'PUT' && id) return send(200, await files.write(id, JSON.parse(decodeURIComponent(req.headers['x-touchline-career'])), await bodyOf(req)))
      if (req.method === 'DELETE' && id) return send(200, (await files.mark(id)) || {})
      send(404, { error: 'Unknown request.' })
    } catch (e) {
      console.error('Backup:', e.message)
      send(500, { error: e.code === 'EPERM' || e.code === 'EACCES' ? 'the system does not allow writing to the backup folder' : e.code === 'ENOSPC' ? 'the disk is full' : e.message })
    }
  }
}
export default function backups() {
  return {
    name: 'touchline-backups',
    apply: 'serve',
    configureServer(server) {
      const home = resolve(server.config.root, '..'),
        dir = resolve(process.env.TOUCHLINE_BACKUPS || join(home, 'Career-Backups'))
      server.middlewares.use('/__backups', handler(dir, relative(resolve(home, '..'), dir)))
    },
  }
}
