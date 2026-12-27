import { clamp } from './util.js'

// What the viewer sees next. Playback never changes the match, only how much of it is shown.
const ends = [0, 2700, 5400, 6300, 7200]
export function clockText(t, p) {
  if (p > 4) return 'Penalties'
  if (t > ends[p]) return ends[p] / 60 + '+' + Math.ceil((t - ends[p]) / 60) + '’'
  return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
}
const LEVEL = { 'Key moments': 2, Extended: 1, 'Full match': 0 },
  STRIDE = { 'Key moments': 62, Extended: 17, 'Full match': 1 },
  // Time for the players to take their places before a set piece
  WAIT = { corner: 1.5, pen: 1.5, freekick: 0.9, goalkick: 0.6, throw: 0.4 }
// Decides what the viewer sees next: one beat close to real pace, or a short jump through quieter play.
export function nextFrame(live, detail, resumed) {
  const i = live.at,
    last = live.beats.length - 1
  if (i >= last || (live.snaps[i].pause && !resumed)) return null
  const level = LEVEL[detail],
    j = i + 1,
    b = live.beats[j]
  const near = live.inHighlight(j)
  if (!level || (near && near[2] >= level) || b.p === 5 || live.watched?.(j)) {
    const before = live.beats[i],
      real = before.p === b.p ? b.t - before.t : 3
    const metres = Math.hypot((b.to[0] - b.f[0]) * 1.05, (b.to[1] - b.f[1]) * 0.68)
    const shot = b.k === 'shot' || b.k === 'pen' || b.k === 'kick' || !!b.o
    const dur = b.k === 'pen' || b.k === 'kick' ? 2 : shot ? 1.05 : b.k === 'carry' ? clamp(metres / 6.4, 0.85, 2.4) : clamp(Math.max(real * 0.5, metres / 18), 0.95, 2.2)
    return { to: j, dur, wait: WAIT[b.k] || 0, skip: false, hold: b.o === 'goal' ? 3 : b.k === 'kick' ? 0.8 : shot ? 0.65 : b.end ? 0.8 : 0 }
  }
  let to = Math.min(last, i + STRIDE[detail])
  const h = live.nextHighlight(i, level)
  if (h) to = Math.min(to, h[0] - 1)
  const w = live.nextWatched?.(i)
  if (w) to = Math.min(to, w.from - 1)
  for (let k = j; k <= to; k++)
    if (live.snaps[k].pause || live.beats[k].next === 'pens') {
      to = k
      break
    }
  return { to: Math.max(j, to), dur: 1.2, skip: true, hold: 0 }
}
