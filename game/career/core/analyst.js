import { STAT } from './match.js'
import { mentalities, shapes } from '../../data.js'

const S = Object.fromEntries(STAT.map((k, i) => [k, i]))
const flank = ['left', 'centre', 'right']
// Turns the numbers on screen into advice. Every note carries its evidence, and an action the engine responds to.
export function analyse(live, side, names) {
  const s = live.snap,
    us = s.st[side],
    them = s.st[1 - side],
    setup = s.setup[side],
    min = s.min[0],
    diff = s.score[side] - s.score[1 - side]
  const good = [],
    bad = []
  const total = us[S.possession] + them[S.possession] || 1,
    share = Math.round((us[S.possession] / total) * 100),
    xg = [us[S.xg], them[S.xg]]
  const n = (id) => names[id] || 'A player',
    on = s.on[side].filter(Boolean)
  const legs = on.filter((p) => p.id !== s.on[side][0]?.id).sort((a, b) => a.e - b.e),
    left = (s.p > 2 ? 6 : 5) - s.used[side]
  const set = (key, value, label) => (setup[key] === value ? null : { key, value, label: label || value })

  // What is working
  if (xg[0] > xg[1] + 0.25) good.push({ text: 'We are creating the better chances: ' + xg[0].toFixed(2) + ' expected goals to ' + xg[1].toFixed(2) + '.' })
  if (share >= 56) good.push({ text: 'We have ' + share + '% of the ball and have completed ' + Math.round((us[S.passes] / Math.max(1, us[S.tried])) * 100) + '% of our passes.' })
  const lanes = s.lanes[side],
    entries = lanes[0] + lanes[1] + lanes[2],
    top = lanes.indexOf(Math.max(...lanes))
  if (entries >= 8 && lanes[top] / entries > 0.42) good.push({ text: lanes[top] + ' of our ' + entries + ' attacks have come through the ' + flank[top] + '.', act: set('Focus', ['Left flank', 'Through middle', 'Right flank'][top], 'Focus attacks there') })
  if (us[S.counter] >= 3) good.push({ text: 'We have had ' + us[S.counter] + ' shots on the break. They are slow to get back.', act: set('Transition', 'Counterattack', 'Break forward faster') })
  const best = [...on].sort((a, b) => b.r - a.r)[0]
  if (best && best.r >= 7.2) good.push({ text: n(best.id) + ' is our best player so far with a rating of ' + best.r.toFixed(1) + '.' })
  if (them[S.shots] <= 3 && min > 30) good.push({ text: 'Our defence is on top. They have had only ' + them[S.shots] + (them[S.shots] === 1 ? ' shot.' : ' shots.') })

  // What needs attention
  const hurt = on.find((p) => p.hurt)
  if (hurt) bad.push({ text: n(hurt.id) + ' is injured and cannot continue at full pace.', act: left ? { open: 'Tactics', label: 'Replace him' } : null, urgent: true })
  if (xg[1] > xg[0] + 0.35) bad.push({ text: 'They are creating better chances: ' + xg[1].toFixed(2) + ' expected goals to our ' + xg[0].toFixed(2) + '.', act: set('Mentality', mentalities[Math.max(1, mentalities.indexOf(setup.Mentality) - 1)], 'Commit fewer players') })
  const roams = setup.Movement === 'Free'
  if (them[S.counter] >= 3 && roams) bad.push({ text: 'They have had ' + them[S.counter] + ' shots on the break while our players were away from their positions.', act: { key: 'Movement', value: 'Normal', label: 'Hold positions more' } })
  else if (them[S.counter] >= 3) bad.push({ text: 'They have had ' + them[S.counter] + ' shots on the counter-attack after we lost the ball.', act: set('Transition', 'Regroup', 'Regroup when we lose it') })
  else if (them[S.shots] >= us[S.shots] + 4) bad.push({ text: 'They have had ' + them[S.shots] + ' shots to our ' + us[S.shots] + '. We are letting them shoot too easily.', act: set('Pressing', 'More often', 'Close them down sooner') })
  const togo = (s.p > 2 ? 120 : 90) - min
  if (diff < 0 && min >= 60 && togo > 0) bad.push({ text: 'We are behind with ' + togo + (togo === 1 ? ' minute' : ' minutes') + ' to play.', act: set('Mentality', mentalities[Math.min(6, mentalities.indexOf(setup.Mentality) + 1)], 'Push forward') })
  // The way we defend: lost duels against man-markers, or too much time on the ball against a zonal side
  const beaten = setup.Defending === 'Man to man' ? live.beats.slice(0, live.at + 1).filter((b) => b.k === 'dribble' && b.s !== side).length : 0,
    accuracy = Math.round((them[S.passes] / Math.max(1, them[S.tried])) * 100)
  if (beaten >= 7) bad.push({ text: 'They have dribbled past their marker ' + beaten + ' times, with nobody behind him to help.', act: { key: 'Defending', value: 'Zonal', label: 'Guard zones instead' } })
  else if ((setup.Defending || 'Zonal') === 'Zonal' && share <= 45 && accuracy >= 86 && min >= 30 && min < 80 && diff <= 0 && (live.input[side ? 'away' : 'home'].familiarity ?? 0.8) >= 0.7)
    bad.push({ text: 'They have ' + (100 - share) + '% of the ball and complete ' + accuracy + '% of their passes. We give them too much time.', act: { key: 'Defending', value: 'Hybrid press', label: 'Press around the ball' } })
  if (share >= 55 && us[S.shots] <= 6 && min >= 35 && diff <= 0 && !roams) bad.push({ text: 'We have ' + share + '% of the ball but only ' + us[S.shots] + (us[S.shots] === 1 ? ' shot' : ' shots') + '. They know where to find our players.', act: { key: 'Movement', value: setup.Movement === 'Strict' ? 'Normal' : 'Free', label: 'Give them more freedom' } })
  if (diff > 0 && min >= 75 && setup.Tempo !== 'Lower') bad.push({ text: 'We are ahead with little time left. There is no need to rush.', act: set('Tempo', 'Lower', 'Slow the game down') })
  const lost = s.lanes[1 - side],
    theirs = lost[0] + lost[1] + lost[2],
    way = lost.indexOf(Math.max(...lost))
  if (theirs >= 8 && lost[way] / theirs > 0.45) bad.push({ text: lost[way] + ' of their ' + theirs + ' attacks have come down our ' + (way === 0 ? 'right side' : way === 2 ? 'left side' : 'middle') + '.', act: { open: 'Tactics', label: 'Adjust roles there' } })
  if (legs[0] && legs[0].e <= 58 && min >= 50) bad.push({ text: n(legs[0].id) + ' is down to ' + legs[0].e + '% condition.', act: left ? { open: 'Tactics', label: 'Bring on fresh legs' } : null })
  else if (setup.Pressing === 'More often' && min >= 55 && legs.slice(0, 5).reduce((a, p) => a + p.e, 0) / 5 < 63) bad.push({ text: 'The pressing is costing energy. Our five most tired players average ' + Math.round(legs.slice(0, 5).reduce((a, p) => a + p.e, 0) / 5) + '%.', act: set('Pressing', 'Standard', 'Ease off the press') })
  const risk = on.find((p, i) => p.y === 1 && ['CB', 'LB', 'RB', 'DM', 'LWB', 'RWB'].includes(shapes[setup.Formation][s.on[side].indexOf(p)]?.[0]))
  if (risk && min < 85) bad.push({ text: n(risk.id) + ' is on a yellow card in a defensive position.', act: left ? { open: 'Tactics', label: 'Protect him' } : null })
  if (us[S.shots] <= 2 && min > 28) bad.push({ text: 'We have had only ' + us[S.shots] + (us[S.shots] === 1 ? ' shot' : ' shots') + '. The team needs more support in attack.', act: set('Mentality', mentalities[Math.min(6, mentalities.indexOf(setup.Mentality) + 1)], 'Commit more players') })

  if (!good.length) {
    const level = Math.abs(us[S.shots] - them[S.shots]) <= 2 && diff >= 0
    good.push({
      text:
        min < 12
          ? 'It is too early to judge. Both teams are finding their feet.'
          : level
            ? 'We are matching them: ' + us[S.shots] + ' shots to ' + them[S.shots] + ' and ' + share + '% possession.'
            : share >= 50
              ? 'We have had ' + share + '% of the ball. Now we need to do more with it.'
              : best
                ? n(best.id) + ' has been our steadiest player with a rating of ' + best.r.toFixed(1) + '.'
                : 'Nothing stands out yet.',
    })
  }
  if (!bad.length) bad.push({ text: min < 12 ? 'Watch how they use the ball before making changes.' : 'Nothing urgent. ' + (legs[0] ? n(legs[0].id) + ' has the lowest condition at ' + legs[0].e + '%.' : '') })
  return { good: good.slice(0, 3), bad: bad.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0)).slice(0, 3) }
}
// Commentary for one beat. "done" is true once the outcome is on screen.
const pick = (list, n) => list[n % list.length]
export function commentary(live, i, names, clubs, done = true) {
  const b = live.beats[i],
    at = live.snaps[i]
  if (!b) return ['', '']
  const who = (s, slot) => {
    const p = live.snaps[Math.max(0, i - 1)].on[s][slot] || at.on[s][slot]
    return p ? names[p.id] || 'The player' : clubs[s]
  }
  const a = who(b.s, b.a),
    r = b.r != null ? who(b.rs, b.r) : '',
    n = b.n
  if (b.end && done) return b.next === 'half' ? ['Half-time.', 'The teams head for the dressing rooms.'] : b.next === 'extra' ? ['Full-time.', 'Nothing between them. We go to extra time.'] : b.next === 'turn' ? ['Extra-time break.', 'Fifteen minutes to go.'] : b.next === 'pens' ? ['It goes to penalties!', 'The managers choose their takers.'] : ['Full-time.', 'That is the final whistle.']
  if (b.k === 'kick') return done ? [a, b.o === 'goal' ? 'scores from the spot!' : 'is denied! The keeper guesses right.'] : [a, 'steps up...']
  if (b.k === 'pen') return !done ? [a, 'places the ball on the spot...'] : b.o === 'goal' ? ['GOAL! ' + a, 'converts the penalty!'] : [a, b.o === 'saved' ? 'sees the penalty saved!' : 'puts the penalty off target!']
  if (b.k === 'shot' || b.o) {
    if (!done) return [a, b.how === 'head' ? 'rises to head it...' : b.origin === 'direct' ? 'goes for goal from the free kick...' : pick(['shoots!', 'pulls the trigger...', 'lets fly!', 'goes for goal...'], n)]
    if (b.o === 'goal') return ['GOAL! ' + a, pick(['finds the net!', 'makes no mistake!', 'scores for ' + clubs[b.s] + '!', 'finishes it off!'], n)]
    if (b.o === 'saved') return [a, b.rebound ? 'is denied, but the ball is still loose!' : pick(['forces a save.', 'is denied by the keeper.', 'sees his effort held.'], n)]
    if (b.o === 'block') return [a, pick(['has his shot blocked.', 'hits a defender.'], n)]
    if (b.o === 'post') return [a, 'hits the post!']
    return [a, pick(['puts it wide.', 'misses the target.', 'drags it past the post.'], n)]
  }
  const other = b.rs !== b.s
  switch (b.k) {
    case 'carry':
      return [a, pick(['drives forward.', 'carries the ball on.', 'moves into space.', 'looks for options.'], n)]
    case 'dribble':
      return [a, pick(['beats his man!', 'skips past the challenge.', 'gets away from his marker.'], n)]
    case 'tackle':
      return [other ? r : a, pick(['wins the ball back.', 'makes a strong tackle.', 'times the challenge well.'], n)]
    case 'foul':
      return [a, 'is brought down. Free kick.']
    case 'offside':
      return [a, 'plays it through, but the flag is up.']
    case 'cross':
      return [a, other ? 'crosses, but it is cleared.' : b.out ? 'crosses, and it goes behind.' : 'crosses to ' + r + '!']
    case 'corner':
      return [a, done ? (other ? 'takes the corner. Cleared away.' : 'swings the corner in.') : 'prepares to take the corner.']
    case 'through':
      return [a, other ? 'tries to thread a pass, but ' + r + ' reads it.' : 'slips ' + r + ' through!']
    case 'long':
      return [a, other ? 'goes long. ' + r + ' deals with it.' : 'plays a long pass to ' + r + '.']
    case 'clear':
      return [a, 'clears the danger.']
    case 'throw':
      return [a, 'takes the throw-in.']
    case 'freekick':
      return [a, 'takes the free kick.']
    case 'goalkick':
      return [a, 'restarts from the goal kick.']
    case 'kickoff':
      return [clubs[b.s], 'get us under way.']
    case 'sub':
      return [clubs[b.s], 'make a change.']
    default:
      return [a, other ? 'gives it away to ' + r + '.' : pick(['finds ' + r + '.', 'plays it to ' + r + '.', 'keeps it moving to ' + r + '.', 'picks out ' + r + '.'], n)]
  }
}
