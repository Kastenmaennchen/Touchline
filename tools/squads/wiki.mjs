// Small reader for the public Wikipedia API: polite, cached, and tolerant of redirects.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
let cache = null
export function useCache(dir) {
  mkdirSync(dir, { recursive: true })
  cache = dir
}
export async function call(params, host = 'en.wikipedia.org') {
  const body = new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params }).toString()
  for (let tries = 0; ; tries++) {
    let j = null,
      wait = 2000 * (tries + 1)
    try {
      const r = await fetch('https://' + host + '/w/api.php', { method: 'POST', headers: { 'User-Agent': 'squad-import-script/1.0', 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(60000) })
      wait = Math.max(wait, 1000 * (+r.headers.get('retry-after') || 0))
      if (r.ok) j = await r.json()
    } catch {}
    if (j && !j.error) {
      await pause(120)
      return j
    }
    if (tries > 5) throw Error('The API did not answer: ' + JSON.stringify(j?.error || body.slice(0, 200)))
    await pause(wait)
  }
}
// Returns a map from the requested title to { title, text, at }. "lead" keeps only the part before the first heading.
export async function pages(titles, { lead = false, size = 50, log = () => {} } = {}) {
  const out = new Map(),
    name = (t) => cache + '/' + createHash('sha1').update((lead ? 'lead/' : 'page/') + t).digest('hex') + '.json'
  // Every page is cached on its own, so a second run only asks for what is new.
  const list = [...new Set(titles)].filter((t) => {
    if (!cache || !existsSync(name(t))) return true
    const p = JSON.parse(readFileSync(name(t), 'utf8'))
    if (p) out.set(t, p)
    return false
  })
  for (let i = 0; i < list.length; i += size) {
    const batch = list.slice(i, i + size),
      base = { action: 'query', prop: 'revisions', rvprop: 'content|timestamp', rvslots: 'main', redirects: '1', titles: batch.join('|'), ...(lead ? { rvsection: '0' } : {}) }
    const alias = new Map(),
      found = new Map()
    for (let more = {}; more; ) {
      const j = await call({ ...base, ...more })
      for (const x of [...(j.query.normalized || []), ...(j.query.redirects || [])]) alias.set(x.from, x.to)
      for (const p of j.query.pages) if (p.revisions?.[0]) found.set(p.title, { title: p.title, text: p.revisions[0].slots.main.content || '', at: p.revisions[0].timestamp })
      more = j.continue || null
    }
    for (const t of batch) {
      let x = t
      for (let k = 0; k < 4 && alias.has(x); k++) x = alias.get(x)
      if (found.has(x)) out.set(t, found.get(x))
      if (cache) writeFileSync(name(t), JSON.stringify(found.get(x) || null))
    }
    log(Math.min(i + size, list.length) + '/' + list.length)
  }
  return out
}
// --- Wikitext ---------------------------------------------------------------------------------------------------------
// Every template in a text, innermost included, as { name, args, at, end }.
export function templates(text) {
  const open = [],
    out = []
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] === '{' && text[i + 1] === '{') {
      open.push(i)
      i++
    } else if (text[i] === '}' && text[i + 1] === '}' && open.length) {
      const at = open.pop(),
        parts = split(text.slice(at + 2, i))
      out.push({ name: parts[0].trim().toLowerCase().replaceAll('_', ' '), args: named(parts.slice(1)), at, end: i + 2 })
      i++
    }
  }
  return out.sort((a, b) => a.at - b.at)
}
// Splits at top-level pipes only, so links and nested templates stay whole.
export function split(s) {
  const parts = ['']
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i, i + 2)
    if (two === '{{' || two === '[[') depth++
    if (two === '}}' || two === ']]') depth--
    if (two === '{{' || two === '[[' || two === '}}' || two === ']]') {
      parts[parts.length - 1] += two
      i++
    } else if (s[i] === '|' && depth <= 0) parts.push('')
    else parts[parts.length - 1] += s[i]
  }
  return parts
}
function named(parts) {
  const o = {}
  let n = 0
  for (const p of parts) {
    const m = p.match(/^\s*([\w .\-]+?)\s*=([\s\S]*)$/)
    if (m) o[m[1].toLowerCase()] = m[2].trim()
    else o[++n] = p.trim()
  }
  return o
}
export const strip = (s = '') => {
  let t = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '')
  t = t.replace(/\{\{(?:lang|nowrap|nobr|nihongo|small|not a typo|proper name)\|(?:[a-z-]{2,7}\|)?([^{}|]*)[^{}]*\}\}/gi, '$1')
  for (let i = 0; i < 4; i++) t = t.replace(/\{\{[^{}]*\}\}/g, '')
  return t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
}
export const linkOf = (s = '') => {
  const m = s.match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/)
  return m ? m[1].trim().replaceAll('_', ' ').replace(/^:/, '') : null
}
// The sections of a club page that make up the senior squad
export function firstTeam(sections) {
  const main = sections.find((s) => s.list.length > 9 && !/loan|reserve|under|academy|youth|retired|former/i.test(s.h))
  return main ? [main, ...sections.filter((s) => s !== main && /under contract|unregistered|other players/i.test(s.h))] : []
}
