import { shapes } from './data.js'
export const fallback = { injury: true, tired: true, threshold: 65 }
export const formations = {
  Width: ['Narrow', 'Standard', 'Wide'],
  Focus: ['Mixed', 'Left flank', 'Through middle', 'Right flank'],
  Transition: ['Regroup', 'Counter-press', 'Counterattack'],
}
const fullback = ['Full-back', 'Wing-back', 'Inverted full-back']
const winger = ['Winger', 'Inside forward', 'Wide playmaker']
export const roleOptions = {
  GK: ['Goalkeeper', 'Sweeper keeper'],
  CB: ['Central defender', 'Ball-playing defender', 'Stopper'],
  LB: fullback,
  RB: fullback,
  LWB: fullback,
  RWB: fullback,
  DM: ['Anchor', 'Deep playmaker', 'Ball winner'],
  CM: ['Box-to-box', 'Playmaker', 'Ball winner', 'Mezzala'],
  AM: ['Advanced playmaker', 'Shadow striker', 'Trequartista'],
  LW: winger,
  RW: winger,
  LM: winger,
  RM: winger,
  ST: ['Advanced forward', 'False nine', 'Target forward', 'Pressing forward'],
}
export function lookup(setup, i) {
  const pos = shapes[setup.Formation][i][0]
  const roles = roleOptions[pos],
    key = setup.Formation + '/' + i
  const duties =
    pos === 'GK' || pos === 'CB'
      ? ['Defend', 'Cover']
      : pos === 'ST' || pos === 'AM'
        ? ['Support', 'Attack']
        : ['Defend', 'Support', 'Attack']
  const initial = pos === 'LWB' || pos === 'RWB' ? 1 : 0
  const defaultDuty = ['CB', 'GK', 'DM'].includes(pos)
    ? 'Defend'
    : ['ST', 'LW', 'RW'].includes(pos)
      ? 'Attack'
      : 'Support'
  const { role = roles[initial], duty = defaultDuty } = setup.roles[key] || {}
  return { pos, roles, duties, role, duty, key, defaultDuty }
}
export function offset(setup, i) {
  const { role, duty, defaultDuty } = lookup(setup, i)
  const x =
    {
      'Sweeper keeper': 2,
      'Ball-playing defender': 2,
      Stopper: 3,
      'Wing-back': 4,
      'Inverted full-back': 2,
      'Deep playmaker': -2,
      'Ball winner': 1,
      Playmaker: -2,
      Mezzala: 2,
      'Shadow striker': 4,
      Trequartista: 2,
      'Inside forward': 2,
      'Wide playmaker': -3,
      'False nine': -7,
      'Target forward': -2,
      'Pressing forward': -3,
    }[role] || 0
  const depth = { Defend: -3, Cover: -6, Support: 0, Attack: 4 }
  const width =
    {
      'Inverted full-back': -0.32,
      'Inside forward': -0.29,
      'Wide playmaker': -0.17,
      'Wing-back': 0.09,
      Mezzala: 0.28,
    }[role] || 0
  return [x + depth[duty] - depth[defaultDuty], width]
}
const cover = {
  GK: ['GK'],
  RB: ['RB', 'CB', 'LB'],
  LB: ['LB', 'CB', 'RB'],
  CB: ['CB', 'LB', 'RB', 'DM'],
  CM: ['CM', 'DM', 'AM'],
  DM: ['DM', 'CM', 'CB'],
  AM: ['AM', 'CM', 'LW', 'RW'],
  LW: ['LW', 'RW', 'AM', 'ST'],
  RW: ['RW', 'LW', 'AM', 'ST'],
  ST: ['ST', 'LW', 'RW', 'AM'],
}
export function replacement(squad, setup, i, limit = 0) {
  const pos = shapes[setup.Formation][i][0],
    choices = cover[{ LWB: 'LB', RWB: 'RB', RM: 'RW', LM: 'LW' }[pos] || pos]
  return squad
    .slice(11)
    .filter((p) => !p.injured && p.fitness > limit && choices.includes(p.pos))
    .sort(
      (a, b) =>
        choices.indexOf(a.pos) - choices.indexOf(b.pos) ||
        b.fitness - a.fitness,
    )[0]
}
export const startMinute = 41
export const matchSpeed = 15
export function matchStats(minute) {
  const late = minute >= 63,
    scale = (minute - startMinute) / 49
  const n = (start, add) => start + Math.floor(scale * add)
  return [
    ['Possession', late ? '56%' : '58%', late ? '44%' : '42%'],
    ['Shots', n(8, 10), n(6, 7)],
    ['On Target', n(3, 5), n(3, 3)],
    [
      'Expected Goals (xG)',
      (0.98 + scale * 1.28).toFixed(2),
      (0.85 + scale * 0.67).toFixed(2),
    ],
    ['Corners', n(3, 4), n(2, 3)],
    ['Fouls', n(4, 6), n(6, 7)],
    ['Passes completed', n(206, 252), n(163, 210)],
    ['Pass accuracy', '89%', '84%'],
    ['Offsides', n(1, 2), 1],
    ['Saves', n(2, 3), n(3, 5) - (late ? 2 : 1)],
    ['Yellow cards', 0, 1],
  ]
}
export function firstEvents(squad) {
  return [
    ['38’', 'city', 'E. Haaland', 'goal', 'Assist by R. Cherki'],
    ['31’', 'city', 'E. Anderson', 'yellow', 'Late challenge in midfield'],
    ['17’', 'arsenal', squad[9].short, 'goal', 'Assist by ' + squad[8].short],
  ]
}
// Advance once per match minute, including every skipped minute on fast-forward.
export function advance(current, from, to, staff) {
  let squad = [...current.squad],
    off = [...(current.off || [])],
    entries = [],
    alert = ''
  const setup = current.setup
  for (let m = from + 1; m <= to; m++) {
    const stamp = m + '’'
    squad = squad.map((p, i) => {
      if (i > 10 || p.injured) return p
      if (m === 51 && i === 1) {
        entries.unshift([
          stamp,
          'arsenal',
          p.short + ' injured',
          'injury',
          'Muscle strain • Needs a replacement',
        ])
        alert = p.short + ' is injured. Make a change.'
        return { ...p, injured: true, fitness: 18 }
      }
      const drain = i === 0 ? 0.09 : [1, 4, 8, 10].includes(i) ? 0.63 : 0.48
      const load =
        setup.Pressing === 'Less often'
          ? 0.84
          : setup.Pressing === 'More often'
            ? 1.06
            : 1
      const energy = (p.energy ?? p.fitness) - drain * load
      return { ...p, energy, fitness: Math.max(1, Math.round(energy)) }
    })
    if (m === 63) {
      entries.unshift([
        stamp,
        'arsenal',
        squad[9].short,
        'goal',
        'Assist by ' + squad[6].short,
      ])
      alert = 'Goal! ' + squad[9].short + ' puts Arsenal ahead.'
    }
    if (m === 90) continue
    const queue = squad
      .slice(0, 11)
      .filter((p) =>
        p.injured ? staff.injury : staff.tired && p.fitness <= staff.threshold,
      )
      .sort((a, b) => a.fitness - b.fitness)
    for (const p of queue) {
      if (off.length >= 5) break
      const i = squad.indexOf(p),
        sub = replacement(squad, setup, i, p.injured ? 0 : staff.threshold)
      if (!sub) continue
      squad.splice(squad.indexOf(sub), 1)
      squad[i] = sub
      off.push(p.id)
      const reason = p.injured ? 'injury' : 'fatigue at ' + p.fitness + '%'
      entries.unshift([
        stamp,
        'arsenal',
        sub.short + ' for ' + p.short,
        'auto',
        'Assistant manager · ' + reason,
      ])
      alert =
        'Assistant · ' +
        sub.short +
        ' replaces ' +
        p.short +
        ' (' +
        reason +
        ')'
    }
  }
  return { updated: { ...current, squad, off }, entries, alert }
}
