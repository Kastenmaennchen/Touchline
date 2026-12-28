import { shield } from './shield'
import { creditOf } from './career/data/photos.js'
import React, { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Mail,
  CalendarDays,
  Users,
  Waypoints,
  Dumbbell,
  ArrowLeftRight,
  Trophy,
  ArrowRight,
  ChevronRight,
  CloudSun,
  MapPin,
  ClipboardList,
  HeartPulse,
  CheckCheck,
  Search,
  Star,
  Menu,
  X,
  Check,
  CalendarRange,
  PenLine,
  Info,
  Wallet,
  Headset,
  DoorOpen,
} from 'lucide-react'
import { profiles, opponents, standings as getTable, shapes } from './data'
const sections = [
  [
    'Club',
    [
      ['Home', LayoutDashboard],
      ['Inbox', Mail],
      ['Schedule', CalendarDays],
    ],
  ],
  [
    'First Team',
    [
      ['Squad', Users],
      ['Tactics', Waypoints],
      ['Training', Dumbbell],
      ['Coaching Staff', Headset],
      ['Transfers', ArrowLeftRight],
    ],
  ],
  ['Competition', [['League Table', Trophy]]],
]
const fixtures = [
  ['2 Dec', 'Brentford', 94, 'A', '20:15'],
  ['6 Dec', 'Spurs', 6, 'A', '16:30'],
  ['13 Dec', 'Bournemouth', 91, 'H', '14:00'],
  ['20 Dec', 'Man Utd', 1, 'H', '16:30'],
  ['27 Dec', 'Crystal Palace', 31, 'A', '19:00'],
  ['30 Dec', 'Fulham', 54, 'A', '19:30'],
]
const recent = [
  ['21 Nov', 'Newcastle', 4, 'A', '2 – 2'],
  ['7 Nov', 'Hull City', 88, 'H', '1 – 0'],
  ['1 Nov', 'Liverpool', 14, 'A', '0 – 1'],
  ['24 Oct', 'Everton', 11, 'H', '2 – 0'],
  ['18 Oct', 'Nottm Forest', 17, 'A', '1 – 0'],
]
const mails = [
  [
    ClipboardList,
    'Opposition report: Manchester City',
    'Assistant Manager',
    '14:30',
    'City build through Anderson and look for Haaland early when they win the ball. Keep our midfield compact and force the first pass wide.',
    'Our right winger can attack the space behind their left-back when we regain possession. I recommend a positive 4-3-3 with a high press.',
    'Tactics',
  ],
  [
    HeartPulse,
    'First team fitness update',
    'Head Physio',
    '12:15',
    'Calafiori and Eze have the most accumulated fatigue from our last two games.',
    'We should monitor both players after half-time and consider using Hincapié or Tzolis if their condition drops.',
    'Squad',
  ],
  [
    ArrowLeftRight,
    'Scouting update: Alexander Isak',
    'Chief Scout',
    '10:45',
    'Isak leads our shortlist for a mobile centre-forward. He can receive with his back to goal, but he is at his best running into the space between defenders.',
    'Liverpool value him at around €83m in our latest report. That would leave little room in our budget for a midfielder.',
    'Transfers',
  ],
  [
    Dumbbell,
    'Weekly training schedule ready',
    'First Team Coach',
    '09:00',
    'The new schedule starts on Monday with recovery and a match review. We travel to Brentford on Wednesday.',
    'The staff suggest keeping Tuesday light and scheduling recovery after the game.',
    'Training',
  ],
  [
    Trophy,
    'Premier League standings',
    'Data Analyst',
    'Yesterday',
    'We lead the table after eleven matches, six points ahead of Brighton and Manchester City.',
    'A win would put nine points between us and City.',
    'League Table',
  ],
  [
    CalendarDays,
    'December fixtures confirmed',
    'Club Secretary',
    'Yesterday',
    'Our next away match is at Brentford, followed by Spurs away.',
    'The month ends with an evening game at Fulham on 30 December.',
    'Schedule',
  ],
]
const targets = [
  ['Alexander Isak', 14, 'Liverpool', 'ST', 27, 83, 'A+'],
  ['Alejandro Garnacho', 7, 'Aston Villa', 'LW', 22, 55, 'A'],
  ['Bryan Mbeumo', 1, 'Man Utd', 'RW', 27, 52, 'A'],
  ['Adam Wharton', 31, 'Crystal Palace', 'DM', 22, 41, 'B+'],
  ['Milos Kerkez', 14, 'Liverpool', 'LB', 23, 38, 'B+'],
  ['Murillo', 17, 'Nottm Forest', 'CB', 24, 46, 'B'],
  ['João Pedro', 8, 'Chelsea', 'ST', 25, 53, 'A'],
  ['Jarrad Branthwaite', 11, 'Everton', 'CB', 24, 60, 'A'],
]
const sessions = [
  'Recovery',
  'Match review',
  'Possession',
  'Defending',
  'Attacking',
  'Set pieces',
  'Physical',
  'Teamwork',
  'Rest',
]
const plan = [
  [0, 1],
  [2, 3],
  [8, 8],
  [0, 1],
  [4, 5],
  [3, 8],
  [8, 8],
]
export function useClub() {
  const [page, set] = useState('Home'),
    [read, mark] = useState([3, 4, 5]),
    [mail, focus] = useState(0),
    [schedule, train] = useState(plan),
    [shortlist, save] = useState([0, 1]),
    [bids, offer] = useState({}),
    [intensity, setIntensity] = useState('Normal')
  function go(tab) {
    set(tab)
    window.scrollTo(0, 0)
  }
  function message(i) {
    focus(i)
    mark((old) => (old.includes(i) ? old : [...old, i]))
    go('Inbox')
  }
  return {
    page,
    go,
    read,
    mark,
    mail,
    message,
    schedule,
    train,
    shortlist,
    save,
    bids,
    offer,
    intensity,
    setIntensity,
  }
}
function Box({ title, icon: Icon, action, link, children, cls = '' }) {
  return (
    <section className={'panel box ' + cls}>
      <div className="paneltop">
        <h2>
          <Icon />
          {title}
        </h2>
        {action && (
          <button className="link" onClick={action}>
            {link}
            <ChevronRight />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}
function FixtureRow({ item, badge, open }) {
  const [date, name, id, where, time] = item
  return (
    <button className="fixtureRow" onClick={open}>
      <small>{date}</small>
      {badge(id)}
      <strong>{name}</strong>
      <span className="ground">{where}</span>
      <b>{time}</b>
    </button>
  )
}
function MailRow({ id, state }) {
  const [Icon, title, sender, time] = mails[id]
  return (
    <button
      className={'mailRow ' + (state.read.includes(id) ? 'read' : '')}
      onClick={() => state.message(id)}
    >
      <span className={'mailIcon shade' + id}>
        <Icon />
      </span>
      <div>
        <strong>{title}</strong>
        <small>{sender}</small>
      </div>
      <small>{time}</small>
      <i />
    </button>
  )
}
function Home({
  goals,
  started,
  badge,
  current,
  state,
  go,
  enterMatch,
  time,
  resource,
  details,
}) {
  const standings = getTable(started ? goals : 0)
  return (
    <div className="homegrid">
      <section className="panel matchcard">
        <div
          className="arena"
          style={{
            backgroundImage:
              'linear-gradient(180deg,rgba(8,15,32,.65),rgba(10,19,37,.57) 50%,rgba(9,17,33,.88)),url("' +
              resource('clubs/emirates.jpg') +
              '")',
          }}
        >
          <div className="matchday">
            <span className="lion">
              <Trophy />
            </span>
            Premier League <i /> Matchweek 12
          </div>
          <button
            className="versus"
            aria-label={started ? 'Resume match' : 'Open match'}
            onClick={enterMatch}
          >
            <span>{badge('arsenal')}Arsenal</span>
            <div>
              <small>
                {started
                  ? time === '90:00'
                    ? 'FULL-TIME'
                    : 'PAUSED'
                  : 'TODAY'}
              </small>
              <b>{started ? goals + ' – 1' : '16:30'}</b>
              <small>{started ? time : 'KICK-OFF'}</small>
            </div>
            <span>{badge('city')}Man City</span>
          </button>
          <div className="weather">
            <MapPin />
            Emirates Stadium <i />
            <CloudSun />
            14°C
          </div>
          <button
            className="credit"
            aria-label="Photo credits"
            onClick={() =>
              details([
                'Photo credits',
                <div className="credits">
                <p>
                  “Emirates Stadium – East stand Club Level” by{' '}
                  <a
                    href="https://commons.wikimedia.org/wiki/File:Emirates_Stadium_-_East_stand_Club_Level.jpg"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ed g2s
                  </a>
                  ,{' '}
                  <a
                    href="https://creativecommons.org/licenses/by-sa/3.0/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    CC BY-SA 3.0
                  </a>
                  . Displayed with a dark overlay.
                </p>
                <PlayerCredits />
                </div>,
              ])
            }
          >
            <Info />
          </button>
        </div>
        <div className="matchActions">
          <Waypoints />
          {current.setup.Formation}
          <span className="divider" />
          <i className="positive" />
          {current.setup.Mentality}
          <button className="link" onClick={() => go('Tactics')}>
            Edit Tactics
            <ChevronRight />
          </button>
        </div>
      </section>
      <Box
        title="League Table"
        icon={Trophy}
        action={() => go('League Table')}
        link="Full table"
        cls="miniLeague"
      >
        <div className="minirow headings">
          <span>Pos</span>
          <span>Club</span>
          <span>P</span>
          <span>GD</span>
          <span>Pts</span>
        </div>
        {standings.slice(0, 6).map(([name, p, pts, gd], i) => (
          <div
            key={name}
            className={'minirow ' + (name === 'Arsenal' ? 'us' : '')}
          >
            <small>{i + 1}</small>
            <div>
              {badge(standings[i][4])}
              {name}
            </div>
            <span>{p}</span>
            <span>+{gd}</span>
            <b>{pts}</b>
          </div>
        ))}
      </Box>
      <Box
        title="Inbox"
        icon={Mail}
        action={() => go('Inbox')}
        link="View inbox"
        cls="letters"
      >
        {mails.slice(0, 4).map((_, i) => (
          <MailRow key={i} id={i} state={state} />
        ))}
      </Box>
      <Box
        title="Upcoming Fixtures"
        icon={CalendarDays}
        action={() => go('Schedule')}
        link="Schedule"
        cls="coming"
      >
        {fixtures.slice(0, 4).map((item) => (
          <FixtureRow
            key={item[0]}
            item={item}
            badge={badge}
            open={() =>
              details([item[1], <FixtureDetails {...{ item, badge }} />])
            }
          />
        ))}
      </Box>
    </div>
  )
}
function Inbox({ state, go }) {
  const { read, mark, mail } = state
  const [Icon, title, sender, time, line, body, tab] = mails[mail]
  const [unread, filter] = useState(false)
  useEffect(() => {
    mark((old) => (old.includes(mail) ? old : [...old, mail]))
  }, [mail])
  return (
    <div className="inboxgrid">
      <section className="panel letters">
        <div className="mailfilters">
          <button
            className={!unread ? 'selected' : ''}
            onClick={() => filter(false)}
          >
            All mail
          </button>
          <button
            className={unread ? 'selected' : ''}
            onClick={() => filter(true)}
          >
            Unread ({mails.length - read.length})
          </button>
          <button
            className="iconbtn"
            title="Mark all as read"
            aria-label="Mark all as read"
            onClick={() => mark(mails.map((_, i) => i))}
          >
            <CheckCheck />
          </button>
        </div>
        {mails.map((_, i) =>
          unread && read.includes(i) ? null : (
            <div className={mail === i ? 'currentmail' : ''} key={i}>
              <MailRow id={i} state={state} />
            </div>
          ),
        )}
        {unread && read.length === mails.length && <p>No unread mail.</p>}
      </section>
      <section className="panel letter">
        <div className={'mailIcon shade' + mail}>
          <Icon />
        </div>
        <h2>{title}</h2>
        <small>
          {sender} · {time}
        </small>
        <p>{line}</p>
        <p>{body}</p>
        <button className="primary" onClick={() => go(tab)}>
          Open {tab}
          <ArrowRight />
        </button>
      </section>
    </div>
  )
}
function FixtureDetails({ item, badge }) {
  const [date, name, id, where, time] = item
  return (
    <div className="fixtureDetail">
      {badge(id)}
      <h2>Arsenal vs {name}</h2>
      <p>{where === 'H' ? 'Home' : 'Away'} · Premier League</p>
      <p>
        {date} 2026 ·{' '}
        {time.includes('–') ? 'Result ' + time : 'Kick-off ' + time}
      </p>
    </div>
  )
}
function Schedule({ badge, details, enterMatch, started, time }) {
  return (
    <div className="schedulepage">
      <Box title="November – December 2026" icon={CalendarDays}>
        <FixtureRow
          item={['29 Nov', 'Man City', 'city', 'H', started ? time : '16:30']}
          badge={badge}
          open={enterMatch}
        />
        {fixtures.map((item) => (
          <FixtureRow
            key={item[0]}
            item={item}
            badge={badge}
            open={() =>
              details([item[1], <FixtureDetails {...{ item, badge }} />])
            }
          />
        ))}
      </Box>
      <Box title="Recent Results" icon={Trophy}>
        {recent.map((item) => (
          <FixtureRow
            key={item[0]}
            item={item}
            badge={badge}
            open={() =>
              details([item[1], <FixtureDetails {...{ item, badge }} />])
            }
          />
        ))}
      </Box>
    </div>
  )
}
function Training({ state, Pick, details, notify }) {
  const { schedule, train, intensity, setIntensity } = state
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  function edit(day, slot) {
    details([
      days[day] +
        ' ' +
        [30, 1, 2, 3, 4, 5, 6][day] +
        (day ? ' Dec · ' : ' Nov · ') +
        (slot ? 'Afternoon' : 'Morning'),
      <div className="sessionlist">
        {sessions.map((session, i) => (
          <button
            key={i}
            onClick={() => {
              const next = schedule.map((row) => [...row])
              next[day][slot] = i
              train(next)
              details(null)
              notify('Session updated')
            }}
          >
            <i className={'dot ses' + i} />
            {session}
            {schedule[day][slot] === i && <Check />}
          </button>
        ))}
      </div>,
    ])
  }
  const blocks = schedule.flat(),
    work = blocks.filter((i) => i > 1 && i !== 8).length
  return (
    <div className="trainingpage">
      <section className="panel">
        <div className="paneltop">
          <h2>
            <CalendarRange />
            30 Nov – 6 Dec
          </h2>
          <div className="intensity">
            <small>Intensity</small>
            <Pick
              options={['Light', 'Normal', 'High']}
              value={intensity}
              set={setIntensity}
            />
          </div>
        </div>
        <div className="week">
          {days.map((day, d) => (
            <div key={day}>
              <h3>
                {day} {[30, 1, 2, 3, 4, 5, 6][d]}
              </h3>
              {schedule[d].map((s, slot) => (
                <button
                  className={'session ses' + s}
                  key={slot}
                  onClick={() => edit(d, slot)}
                >
                  <small>
                    {slot ? 'PM' : 'AM'}
                    <PenLine />
                  </small>
                  <span>{sessions[s]}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>
      <div className="trainbottom">
        <Box icon={Dumbbell} title="Weekly Workload">
          <div className="workload">
            {[
              ['Team sessions', work],
              ['Recovery & review', blocks.filter((s) => s <= 1).length],
              ['Rest', blocks.filter((s) => s === 8).length],
            ].map(([label, n]) => (
              <div key={label}>
                <span>{label}</span>
                <div>
                  <i style={{ width: (n / 14) * 100 + '%' }} />
                </div>
                <b>{n}</b>
              </div>
            ))}
          </div>
        </Box>
        <Box icon={ClipboardList} title="Coach’s Notes">
          <div className="notes">
            <p>
              {intensity === 'High' || work >= 11
                ? 'A heavy week can increase fatigue. Allow time for recovery after physical work.'
                : intensity === 'Light'
                  ? 'A light week gives tired players more time to recover.'
                  : 'The next game is at Brentford on 2 December. Keep the workload light between our two away games.'}
            </p>
            <button
              className="control"
              onClick={() => {
                train(plan)
                setIntensity('Normal')
                notify('Coach’s plan restored')
              }}
            >
              Restore coach’s plan
            </button>
          </div>
        </Box>
      </div>
    </div>
  )
}
function SquadList({ current, Condition, face, go, details, started }) {
  const [query, search] = useState(''),
    [group, filter] = useState('All players')
  const away = group === 'Man City'
  const list = away
    ? opponents
    : [
        ...current.squad,
        ...profiles.filter((p) => !current.squad.some((x) => x.id === p.id)),
      ]
  return (
    <section className="panel listpanel">
      <div className="listbar">
        <div className="mailfilters">
          {['All players', 'Starting XI', 'Bench', 'Man City'].map((tab) => (
            <button
              key={tab}
              className={tab === group ? 'selected' : ''}
              onClick={() => filter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <label>
          <Search />
          <input
            placeholder="Find player"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className="sourced">
        Premier League · 2026/27{' '}
        <span>{list.length} players · Squad data as of 24 Dec 2026</span>
      </div>
      <div className="listscroll">
        <div className="srow rowlabels">
          <span>#</span>
          <span>Player</span>
          <span>Pos</span>
          <span>Age</span>
          <span>Starts</span>
          <span>Goals</span>
          <span>Condition</span>
          <span>Selection</span>
        </div>
        {list
          .filter(
            (p, i) =>
              p.name.toLowerCase().includes(query.toLowerCase()) &&
              (away ||
                group === 'All players' ||
                (group === 'Starting XI'
                  ? i < 11
                  : i >= 11 && i < Math.min(20, current.squad.length))),
          )
          .map((p) => {
            const i = away ? opponents.indexOf(p) : current.squad.indexOf(p),
              pos =
                !away && i >= 0 && i < 11
                  ? shapes[current.setup.Formation][i][0]
                  : p.pos
            return (
              <button
                className="srow"
                key={p.id}
                onClick={() =>
                  details([
                    p.name,
                    <div>
                      <div className="profile">
                        {face(p)}
                        <div>
                          <h2>
                            #{p.num} · {pos}
                          </h2>
                          <small>
                            {away ? 'Man City' : 'Arsenal'} · Age {p.age}
                          </small>
                        </div>
                      </div>
                      <div className="playerfacts">
                        <span>{p.starts} starts</span>
                        <span>{p.goals} goals</span>
                        <Condition p={p} percent />
                      </div>
                      {away ? (
                        <p>Manchester City · 2026/27</p>
                      ) : i >= 0 ? (
                        <button
                          className="primary"
                          onClick={() => go('Tactics', i)}
                        >
                          Select in Tactics <ArrowRight />
                        </button>
                      ) : (
                        <p>
                          {current.off?.includes(p.id)
                            ? 'Substituted off'
                            : 'Outside the matchday squad'}
                        </p>
                      )}
                    </div>,
                  ])
                }
              >
                <small>{p.num}</small>
                <span>
                  {face(p)}
                  {p.name}
                </span>
                <span>{pos}</span>
                <span>{p.age}</span>
                <span>{p.starts}</span>
                <span>{p.goals}</span>
                <Condition p={p} percent />
                <span className={i >= 0 && i < 11 ? 'green' : ''}>
                  {i < 0
                    ? current.off?.includes(p.id)
                      ? 'Off'
                      : 'Reserve'
                    : i < 11
                      ? started
                        ? 'Playing'
                        : 'Starting XI'
                      : i < 20
                        ? 'Bench'
                        : 'Reserve'}
                </span>
              </button>
            )
          })}
        {!list.some(
          (p, i) =>
            p.name.toLowerCase().includes(query.toLowerCase()) &&
            (away ||
              group === 'All players' ||
              (group === 'Starting XI'
                ? i < 11
                : i >= 11 && i < Math.min(20, current.squad.length))),
        ) && <p className="empty">No players match your search.</p>}
      </div>
    </section>
  )
}
function Offer({ i, state, details, notify, limit, badge }) {
  const [name, id, club, pos, age, value] = targets[i]
  const [fee, setFee] = useState(state.bids[i] || value)
  function confirm(withdraw) {
    const bids = { ...state.bids }
    if (withdraw) delete bids[i]
    else bids[i] = Number(fee)
    state.offer(bids)
    notify(withdraw ? 'Offer withdrawn' : 'Offer recorded for ' + name)
    details(null)
  }
  return (
    <div className="offer">
      <div className="bidclub">
        {badge(id)}
        <div>
          {club}
          <small>
            {pos} · Age {age} · Valued at €{value}m
          </small>
        </div>
      </div>
      <label>
        Offer in € millions
        <input
          type="number"
          step="1"
          min="1"
          max={limit}
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        />
      </label>
      <small>Available budget €{limit}m</small>
      <button
        className="primary"
        disabled={!Number.isInteger(Number(fee)) || fee <= 0 || fee > limit}
        onClick={() => confirm(false)}
      >
        {state.bids[i] ? 'Update' : 'Submit'} Offer
      </button>
      {state.bids[i] && (
        <button className="bare" onClick={() => confirm(true)}>
          Withdraw offer
        </button>
      )}
    </div>
  )
}
function Transfers({ state, badge, details, notify }) {
  const [filter, show] = useState('Scouting'),
    { shortlist, bids, save } = state
  const left = 86 - Object.values(bids).reduce((a, b) => a + b, 0)
  const ids = targets
    .map((_, i) => i)
    .filter(
      (i) =>
        filter === 'Scouting' ||
        (filter === 'Shortlist' ? shortlist.includes(i) : bids[i]),
    )
  return (
    <section className="panel listpanel">
      <div className="listbar">
        <div className="mailfilters">
          {['Scouting', 'Shortlist', 'Offers'].map((tab) => (
            <button
              key={tab}
              className={tab === filter ? 'selected' : ''}
              onClick={() => show(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <span className="budget">
          <Wallet />
          Available budget <b>€{left}m</b>
        </span>
      </div>
      <div className="listscroll">
        <div className="trow rowlabels">
          <span />
          <span>Player</span>
          <span>Club</span>
          <span>Pos</span>
          <span>Age</span>
          <span>Grade</span>
          <span>Value</span>
          <span>Offer</span>
        </div>
        {ids.map((i) => {
          const [name, id, club, pos, age, val, grade] = targets[i],
            saved = shortlist.includes(i)
          return (
            <div key={name} className="trow">
              <button
                title={saved ? 'Remove from shortlist' : 'Shortlist'}
                aria-label={'Shortlist ' + name}
                aria-pressed={saved}
                className="iconbtn"
                onClick={() =>
                  save(
                    saved
                      ? shortlist.filter((j) => j !== i)
                      : [...shortlist, i],
                  )
                }
              >
                <Star fill={saved ? '#ffbf57' : 'none'} />
              </button>
              <strong>{name}</strong>
              <span>
                {badge(id)}
                {club}
              </span>
              <span>{pos}</span>
              <span>{age}</span>
              <b className="green">{grade}</b>
              <span>€{val}m</span>
              <button
                className="control"
                onClick={() =>
                  details([
                    name,
                    <Offer
                      {...{ i, state, details, notify, badge }}
                      limit={left + (bids[i] || 0)}
                    />,
                  ])
                }
              >
                {bids[i] ? '€' + bids[i] + 'm · Edit' : 'Make Offer'}
              </button>
            </div>
          )
        })}
        {!ids.length && (
          <p className="empty">
            {filter === 'Shortlist'
              ? 'Star a player in Scouting to add them here.'
              : 'No active offers. Select a player in Scouting to make an offer.'}
          </p>
        )}
      </div>
    </section>
  )
}
export default function Club({
  clubState: state,
  current,
  resource,
  enterMatch,
  started,
  time,
  clubPage,
  notify,
  tactics,
  table,
  leave,
  ...parts
}) {
  const [dialog, details] = useState(null),
    [drawer, expand] = useState(false)
  const { page, read } = state
  function go(tab, i) {
    expand(false)
    details(null)
    clubPage(tab, i)
  }
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') {
        details(null)
        expand(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const badge = (id) => (
    <img
      alt=""
      className="crest"
      src={shield(id)}
    />
  )
  const props = {
    ...parts,
    current,
    resource,
    badge,
    enterMatch,
    started,
    time: Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0'),
    state,
    go,
    notify,
    details,
  }
  const { Modal } = parts
  return (
    <div className={'club ' + (drawer ? 'drawn' : '')}>
      {drawer && (
        <button
          className="veil"
          aria-label="Close club menu"
          onClick={() => expand(false)}
        />
      )}
      <div className="side">
        <div className="logo">
          <img src={resource('mark.svg')} alt="" />
          TOUCHLINE
          <button className="iconbtn hideMenu" onClick={() => expand(false)}>
            <X />
          </button>
        </div>
        <div className="identity">
          {badge('arsenal')}
          <div>
            Arsenal FC<small>Premier League</small>
          </div>
        </div>
        {sections.map(([title, items]) => (
          <div key={title} className="menuGroup">
            <small>{title}</small>
            {items.map(([name, Icon]) => (
              <button
                key={name}
                aria-label={name}
                className={page === name ? 'active' : ''}
                onClick={() => go(name)}
              >
                <Icon />
                {name}
                {name === 'Inbox' && read.length < mails.length && (
                  <b>{mails.length - read.length}</b>
                )}
              </button>
            ))}
          </div>
        ))}
        {leave && (
          <div className="menuGroup">
            <small>Demo match</small>
            <button onClick={leave}>
              <DoorOpen />
              Main menu
            </button>
          </div>
        )}
        <button className="formblock" onClick={() => go('Schedule')}>
          <small>
            League form <ChevronRight />
          </small>
          <span>
            {['W', 'W', 'L', 'W', 'D'].map((v, i) => (
              <b key={i} className={v}>
                {v}
              </b>
            ))}
          </span>
        </button>
      </div>
      <div className="clubbody">
        <div className="clubhead">
          <button
            className="iconbtn showMenu"
            aria-label="Club Menu"
            onClick={() => expand(true)}
          >
            <Menu />
          </button>
          <h1>{page === 'Home' ? 'Club Overview' : page}</h1>
          <div className="today">
            <CalendarDays />
            Sun, 29 Nov 2026
          </div>
          <button className="primary" onClick={enterMatch}>
            {started
              ? time >= 5400
                ? 'Match Review'
                : 'Return to Match'
              : 'Go to Match'}
            <ArrowRight />
          </button>
        </div>
        <div
          className={'clubcontent sub' + page.replaceAll(' ', '')}
          key={page}
        >
          {page === 'Home' ? (
            <Home {...props} />
          ) : page === 'Inbox' ? (
            <Inbox {...props} />
          ) : page === 'Schedule' ? (
            <Schedule {...props} />
          ) : page === 'Squad' ? (
            <SquadList {...props} />
          ) : page === 'Tactics' ? (
            tactics
          ) : page === 'Training' ? (
            <Training {...props} />
          ) : page === 'Coaching Staff' ? (
            parts.staff
          ) : page === 'Transfers' ? (
            <Transfers {...props} />
          ) : (
            table
          )}
        </div>
      </div>
      {dialog && (
        <Modal title={dialog[0]} close={() => details(null)}>
          <div className="clubdetail">{dialog[1]}</div>
        </Modal>
      )}
    </div>
  )
}

function PlayerCredits() {
  const rows = [...profiles, ...opponents].map((p) => [p.name, creditOf('player:pl:' + p.id)]).filter(([, c]) => c)
  return (
    <>
      <p>Player photos are cropped versions of these files on Wikimedia Commons:</p>
      <ul>
        {rows.map(([name, c]) => (
          <li key={name}>
            <a href={c.page} target="_blank" rel="noreferrer">
              {name}
            </a>{' '}
            by {c.by},{' '}
            {c.terms ? (
              <a href={c.terms} target="_blank" rel="noreferrer">
                {c.licence}
              </a>
            ) : (
              c.licence
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
