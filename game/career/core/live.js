import { createMatch, step, resume, command, report, clockOf, minuteOf } from './match.js'
import { findScenes } from './scenes.js'

// A live match is its starting input, a list of commands and the beat on screen.
// The same three things always rebuild the same match, so a save never needs the engine's internals.
export class Live {
  constructor(input, log = [], at = 0) {
    this.input = input
    this.log = log
    this.people = Object.fromEntries([input.home, input.away].flatMap((t) => [...t.xi, ...t.bench].filter(Boolean).map((p) => [p.id, { short: p.name, full: p.name, num: p.num ?? '', pos: p.pos }])))
    this.build()
    this.at = Math.min(at, this.beats.length - 1)
  }
  build() {
    // Matches saved before versions were stored used the first engine.
    const m = createMatch({ v: 1, ...JSON.parse(JSON.stringify(this.input)) })
    const beats = [],
      snaps = [],
      log = this.log
    let k = 0
    while (!m.over) {
      while (k < log.length && log[k].n <= beats.length) command(m, log[k++])
      if (m.pause) resume(m)
      const beat = step(m)
      if (beats.length > 6000) throw Error('Match did not finish')
      beats.push(beat)
      snaps.push(snapshot(m, beat))
    }
    this.m = m
    this.beats = beats
    this.snaps = snaps
    this.windows = highlights(beats)
    this.scenes = findScenes(beats)
    this.report = report(m)
  }
  get snap() {
    return this.snaps[Math.max(0, this.at)]
  }
  get over() {
    return this.at >= this.beats.length - 1
  }
  get paused() {
    return !!this.snaps[this.at]?.pause
  }
  events(at = this.at) {
    return this.m.ev.slice(0, this.snaps[at]?.ev || 0)
  }
  shots(at = this.at) {
    return this.m.shots.slice(0, this.snaps[at]?.shots || 0)
  }
  // Orders take effect from the next beat. Everything already shown stays exactly the same.
  order(cmd) {
    if (this.over) return this
    this.log = [...this.log, { ...cmd, n: this.at + 1 }]
    this.build()
    return this
  }
  inHighlight(i) {
    return this.windows.find((w) => i >= w[0] && i <= w[1]) || null
  }
  nextHighlight(i, level = 1) {
    return this.windows.find((w) => w[0] > i && w[2] >= level) || null
  }
  // Scenes the viewer has asked to see in full, such as every corner. "watch" holds their names.
  watched(i) {
    const { list, at } = this.scenes
    for (let n = at[Math.min(i, at.length - 1)]; n >= 0 && list[n].from > i - 60; n--) if (this.watch?.includes(list[n].k) && list[n].show && i >= list[n].show[0] && i <= list[n].show[1]) return list[n]
    return null
  }
  nextWatched(i) {
    if (!this.watch?.length) return null
    const { list, at } = this.scenes
    for (let n = at[Math.min(i, at.length - 1)]; n < list.length; n++) if (list[n].show && list[n].from > i && this.watch.includes(list[n].k)) return list[n]
    return null
  }
  save() {
    return { input: this.input, log: this.log, at: this.at }
  }
}
// The full career and the small match record are stored separately. Orders and position only ever grow, so the
// record is used only when it is at least as far along in both. Otherwise an order given while paused would be lost.
export const ahead = (record, live) => !!record && !!live && record.fixture === live.id && record.at >= live.at && record.log.length >= live.log.length
// The team talk already given at the interval on screen
export function talkGiven(live, side) {
  const cmd = live.log.find((c) => c.k === 'talk' && c.side === side && c.n === live.at + 1)
  return cmd ? { tone: cmd.tone, v: live.snaps[Math.min(live.at + 1, live.snaps.length - 1)].react[side] || 0 } : null
}
// Positions describe the start of the beat, with the man on the ball exactly where the ball is.
function snapshot(m, beat) {
  const pos = new Float32Array(44)
  for (let s = 0; s < 2; s++)
    for (let j = 0; j < 11; j++) {
      const x = m.at[s][j * 2],
        y = m.at[s][j * 2 + 1]
      pos[(s * 11 + j) * 2] = s ? 100 - x : x
      pos[(s * 11 + j) * 2 + 1] = s ? 100 - y : y
    }
  if (beat.a != null && beat.k !== 'sub') {
    pos[(beat.s * 11 + beat.a) * 2] = beat.f[0]
    pos[(beat.s * 11 + beat.a) * 2 + 1] = beat.f[1]
  }
  return {
    t: clockOf(m),
    min: minuteOf(m),
    p: m.period,
    score: [...m.score],
    pens: m.pens ? { s: [...m.pens.s], k: m.pens.k.map((x) => x.map((y) => y[1])) } : null,
    pause: !!m.pause,
    pos,
    st: m.teams.map((t) => [...t.st]),
    on: m.teams.map((t) => t.on.map((p) => (p ? { id: p.id, e: Math.round(p.e), r: Math.round(p.r * 10) / 10, y: p.yel, hurt: !!p.hurt, g: p.g, in: p.in } : null))),
    bench: m.teams.map((t) => t.bench.map((p) => p.id)),
    out: m.teams.map((t) => t.out.map((p) => p.id)),
    used: m.teams.map((t) => t.used),
    windows: m.teams.map((t) => t.windows),
    queued: m.teams.map((t) => !!t.queue),
    setup: m.teams.map((t) => t.setup),
    react: m.teams.map((t) => t.reaction ?? null),
    marks: m.teams.map((t) => (t.marks?.some((k) => k >= 0) ? [...t.marks] : null)),
    lanes: m.teams.map((t) => [...t.lanes]),
    lost: m.teams.map((t) => [...t.lost]),
    ev: m.ev.length,
    shots: m.shots.length,
  }
}
// Groups important beats into passages of play. Level 3 has a goal or penalty, level 2 a good chance.
function highlights(beats) {
  const out = []
  beats.forEach((b, i) => {
    const level = b.o === 'goal' || b.k === 'pen' || b.k === 'kick' ? 3 : b.hl === 2 && (b.xg > 0.09 || b.o === 'saved') ? 2 : b.hl === 2 ? 1 : 0
    if (!level) return
    let from = i
    while (from > 0 && i - from < 7 && beats[from - 1].rs === b.s && !beats[from - 1].end) from--
    const to = Math.min(beats.length - 1, i + 1),
      last = out.at(-1)
    if (last && from <= last[1] + 1) {
      last[1] = to
      last[2] = Math.max(last[2], level)
    } else out.push([from, to, level])
  })
  return out
}
