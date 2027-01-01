import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { start, until } from './helpers.js'
import { validate } from '../core/validate.js'
import { KEEP, handler, keeper } from '../../backups.mjs'

const day = (n, hour = 12) => new Date(2027, 0, n, hour).getTime(),
  info = (date, name = 'Test Manager') => ({ name, clubName: 'Arsenal', date }),
  world = (date) => Buffer.from(JSON.stringify({ date }))
async function folder(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'touchline-backups-'))
  try {
    await fn(dir, keeper(dir))
  } finally {
    rmSync(dir, { recursive: true })
  }
}

test('a career comes back from its backup file exactly as it was', () =>
  folder(async (dir, k) => {
    const w = until(start({ seed: 'backup' }), '2026-09-20'),
      text = JSON.stringify(w)
    await k.write(w.id, { at: day(1), info: info(w.date) }, gzipSync(text))
    const [c] = await k.list()
    assert.equal(c.id, w.id)
    assert.equal(c.files[0].info.date, w.date)
    assert.equal(JSON.stringify(validate(JSON.parse(await k.read(c.id, c.files[0].file)))), text)
    // The file itself is an ordinary career file, so it can also be imported without this server.
    const [own] = readdirSync(dir),
      file = JSON.parse(gunzipSync(readFileSync(join(dir, own, c.files[0].file))).toString())
    assert.equal(JSON.stringify(validate(file)), text)
  }))

test('one file is kept for each day played, and going back in time loses nothing', () =>
  folder(async (dir, k) => {
    const put = (at, date) => k.write('career-a', { at, info: info(date) }, world(date)),
      dates = async () => (await k.list())[0].files.map((f) => f.info.date)
    await put(day(1, 10), '2026-08-01')
    await put(day(1, 11), '2026-08-20')
    assert.deepEqual(await dates(), ['2026-08-20'])
    await put(day(2), '2026-09-01')
    assert.deepEqual(await dates(), ['2026-09-01', '2026-08-20'])
    // An older state is opened again on the same day and played past the newer one.
    await put(day(2, 13), '2026-08-20')
    await put(day(2, 14), '2026-09-01')
    assert.deepEqual(await dates(), ['2026-09-01', '2026-09-01', '2026-08-20'])
    for (let n = 3; n < 20; n++) await put(day(n), '2026-10-' + String(n).padStart(2, '0'))
    const last = await dates()
    assert.equal(last.length, KEEP)
    assert.equal(last[0], '2026-10-19')
    assert.equal(readdirSync(join(dir, readdirSync(dir)[0])).length, KEEP)
  }))

test('deleting a career keeps its files, and playing it again revives them', () =>
  folder(async (dir, k) => {
    await k.write('career-a', { at: day(1), info: info('2026-08-01', 'Zoë / O’Neil_1') }, world('2026-08-01'))
    await k.mark('career-a')
    await k.mark('career-a')
    assert.deepEqual((await k.list()).map((c) => [c.deleted, c.files.length]), [[true, 1]])
    assert.deepEqual(readdirSync(dir).map((x) => x.normalize('NFC')), ['Deleted_Zoë-O-Neil-1_career-a'])
    await k.write('career-a', { at: day(2), info: info('2026-08-09') }, world('2026-08-09'))
    assert.deepEqual((await k.list()).map((c) => [c.deleted, c.files.length]), [[false, 2]])
  }))

test('a damaged career never replaces a good backup', () =>
  folder(async (dir, k) => {
    await k.write('career-a', { at: day(1), info: info('2026-08-01') }, world('2026-08-01'))
    const good = gzipSync(world('2026-08-02'))
    await assert.rejects(k.write('career-a', { at: day(1, 13), info: info('2026-08-02') }, good.subarray(0, good.length - 9)))
    await assert.rejects(k.write('career-a', { at: day(1, 13), info: info('2026-08-02') }, Buffer.from('{"date"')))
    await assert.rejects(k.write('../career-a', { at: day(1, 13), info: info('2026-08-02') }, world('2026-08-02')))
    // A stray file in the folder is neither listed nor touched.
    writeFileSync(join(dir, readdirSync(dir)[0], 'notes.json.gz'), 'not a career')
    const [c] = await k.list()
    assert.deepEqual(c.files.map((f) => f.info.date), ['2026-08-01'])
    await assert.rejects(k.read('career-a', '../../secret'))
  }))

test('only the game on this computer can reach the files', () =>
  folder(async (dir) => {
    const server = createServer(handler(dir)).listen(0, '127.0.0.1')
    await new Promise((ok) => server.once('listening', ok))
    const url = 'http://127.0.0.1:' + server.address().port + '/',
      status = (headers, options) => fetch(url, { headers, ...options }).then((r) => r.status)
    try {
      assert.equal(await status({ 'x-touchline': '1' }), 200)
      assert.equal(await status({}), 403)
      assert.equal(await status({ 'x-touchline': '1', 'sec-fetch-site': 'cross-site' }), 403)
      const r = await fetch(url + 'career-a', { method: 'PUT', body: world('2026-08-01'), headers: { 'x-touchline': '1', 'x-touchline-career': encodeURIComponent(JSON.stringify({ at: day(1), info: info('2026-08-01') })) } })
      assert.equal(r.status, 200)
      const { careers } = await (await fetch(url, { headers: { 'x-touchline': '1' } })).json()
      assert.equal(careers[0].files.length, 1)
    } finally {
      server.close()
    }
  }))
