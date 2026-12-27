// Turns the beats of a match into scenes a viewer recognises: corner, free kick, attack, dangerous attack and so on.
// Everything is read from the match as it was played, so the scenes never change a result.
export const SCENES = {
  kickoff: 'Kick-off', build: 'In possession', attack: 'Attack', danger: 'Dangerous attack', counter: 'Counter-attack', corner: 'Corner', free: 'Free kick', freeNear: 'Dangerous free kick',
  pen: 'Penalty', shot: 'Shot', goal: 'Goal', throw: 'Throw-in', goalkick: 'Goal kick', offside: 'Offside', foul: 'Foul', sub: 'Substitution', kick: 'Penalty shootout',
}
// How much a scene matters when several pass by quickly
const WEIGHT = { goal: 9, pen: 8, kick: 8, shot: 7, corner: 6, freeNear: 6, danger: 5, counter: 4, attack: 3, offside: 2, free: 2, foul: 2, sub: 2, goalkick: 1, throw: 1, build: 1, kickoff: 1 }
const FIXED = { kickoff: 'kickoff', corner: 'corner', pen: 'pen', kick: 'kick', throw: 'throw', goalkick: 'goalkick', offside: 'offside', sub: 'sub' }
export function findScenes(beats) {
  const list = [],
    at = new Int32Array(beats.length)
  let now = null,
    won = 0,
    side = -1
  const own = (b, x) => (b.s ? 100 - x : x)
  beats.forEach((b, i) => {
    const from = own(b, b.f[0]),
      kept = b.rs === b.s && !b.out,
      to = kept ? own(b, b.to[0]) : from,
      wide = Math.abs((b.s ? 100 - b.f[1] : b.f[1]) - 50)
    if (b.s !== side) [side, won] = [b.s, from]
    let k = FIXED[b.k]
    if (b.o && b.k !== 'pen' && b.k !== 'kick') k = b.o === 'goal' ? 'goal' : 'shot'
    else if (b.k === 'freekick') k = from > 66 ? 'freeNear' : 'free'
    else if (b.k === 'foul') k = 'foul'
    else if (!k) {
      const last = now?.s === b.s ? now.k : '',
        far = Math.max(from, to)
      // Once an attack is dangerous it stays so until the ball is lost or played back.
      if (far > 82 || (far > 74 && wide < 30) || b.k === 'cross' || (last === 'danger' && from > 66)) k = 'danger'
      // A break: the ball travels a long way forward before the other side has recovered.
      else if (b.fast && far > 50 && far - won > 24) k = 'counter'
      else if (last === 'counter' && from > 45) k = 'counter'
      else k = far > 56 || (last === 'attack' && from > 46) ? 'attack' : 'build'
    }
    if (!now || now.k !== k || now.s !== b.s || ['corner', 'freeNear', 'free', 'shot', 'goal', 'pen', 'kick', 'throw', 'sub', 'foul'].includes(k)) {
      now = { k, s: b.s, from: i, to: i, ...(b.sp ? { sp: b.sp } : {}) }
      list.push(now)
    } else now.to = i
    at[i] = list.length - 1
  })
  // Watching a corner means seeing what comes of it: the clearance, the header or the second ball.
  for (const [n, x] of list.entries()) {
    if (!['corner', 'freeNear', 'danger'].includes(x.k)) continue
    x.show = [x.from, x.to]
    const next = list[n + 1]
    if (next && !['sub', 'kickoff', 'kick'].includes(next.k)) x.show[1] = Math.min(next.to, next.from + (next.k === 'shot' || next.k === 'goal' ? 0 : 1))
  }
  return { list, at }
}
// The scene to name while the picture runs past several of them
export function mainScene({ list, at }, from, to) {
  let best = list[at[Math.min(to, at.length - 1)]]
  for (let n = at[Math.min(from, at.length - 1)]; n <= at[Math.min(to, at.length - 1)]; n++) if (WEIGHT[list[n].k] > WEIGHT[best.k]) best = list[n]
  return best
}
// How many attacks, dangerous attacks and set pieces each side has had up to a beat
export function countScenes({ list }, i) {
  const n = [0, 1].map(() => ({ attack: 0, danger: 0, counter: 0, corner: 0, freeNear: 0 }))
  let last = null
  for (const x of list) {
    if (x.from > i) break
    const c = n[x.s]
    if (x.k === 'corner' || x.k === 'freeNear' || x.k === 'counter') c[x.k]++
    if (x.k === 'danger') c.danger++
    // A move counts once as an attack, however often it slows down and speeds up again.
    const forward = ['attack', 'danger', 'counter'].includes(x.k)
    if (forward && !(last && last.s === x.s && last.forward)) c.attack++
    last = { s: x.s, forward: forward || (last?.s === x.s && last.forward && x.k !== 'build') }
  }
  return n
}
const WAY = { near: 'to the near post', centre: 'to the centre', far: 'to the far post', edge: 'to the edge of the area', short: 'played short', shoot: 'straight at goal' }
export const sceneNote = (x) => (x?.sp ? WAY[x.sp] || '' : '')
// The scenes shown in full in Key moments and Extended. Corners and dangerous free kicks are on unless switched off.
export const WATCH = [['corner', 'Corners', true], ['freeNear', 'Free kicks near goal', true], ['danger', 'Dangerous attacks', false]]
export const watching = (prefs) => WATCH.filter(([k, , usual]) => prefs.scenes?.[k] ?? usual).map(([k]) => k)
// How a set piece or attack ended, in a few words
export function sceneResult({ list }, beats, n) {
  const x = list[n],
    last = beats[x.to]
  for (let i = n; i < Math.min(list.length, n + 3); i++) {
    const y = list[i]
    if (i > n && (y.s !== x.s || !['goal', 'shot'].includes(y.k))) break
    const b = beats[y.from]
    if (b.o) return { goal: 'Goal', saved: 'Shot saved', wide: 'Shot wide', post: 'Hit the post', block: 'Shot blocked' }[b.o] || ''
  }
  const next = list[n + 1]
  if (last.foul) return 'Foul on the keeper'
  if (last.claim) return 'Claimed by the keeper'
  if (last.k === 'offside' || next?.k === 'offside') return 'Offside'
  if (next?.k === 'corner' && next.s === x.s) return 'Won a corner'
  if (next?.k === 'pen' && next.s === x.s) return 'Won a penalty'
  if ((next?.k === 'freeNear' || next?.k === 'free' || next?.k === 'foul') && next.s === x.s) return 'Won a free kick'
  if (next?.k === 'goalkick') return 'Out for a goal kick'
  if (last.cut || last.away) return last.rs === x.s ? 'Won the second ball' : 'Cleared'
  return last.rs === x.s ? 'Kept the ball' : 'Ball lost'
}
