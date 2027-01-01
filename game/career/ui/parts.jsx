import React, { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Star, HeartPulse, Ban, Plane, ArrowRightLeft, Trophy, Smile, Meh, Frown } from 'lucide-react'
import { resource, Photo } from '../../src'
import { ability, stars, rate, fit, places, plays, basePos, keyAttributes, A, ATTR, ATTR_SHORT, GROUPS } from '../core/players.js'
import { banned, bans } from '../core/tactics.js'
import { power } from '../core/world.js'
import { seen } from '../core/market.js'
import { ageOn, daysBetween, dayText } from '../core/util.js'
import { word } from '../core/people.js'
import { NATIONS } from '../data/nations.js'
import { badgeOf } from '../data/badges.js'
import { photoOf, creditOf } from '../data/photos.js'
import { LikesLine, PreferredRoles } from './Roles'

// Every number a player has. Attributes run from 1 to 20 and overall ability from 1 to 100.
export const grade = (v) => (v >= 16 ? 'a4' : v >= 13 ? 'a3' : v >= 9 ? 'a2' : 'a1')
export const abilityGrade = (v) => (v >= 84 ? 'a4' : v >= 74 ? 'a3' : v >= 60 ? 'a2' : 'a1')
export function Rated({ w, v, title }) {
  return (
    <span className="rated" title={title || 'Ability ' + Math.round(v) + ' out of 100'}>
      <b className={abilityGrade(v)}>{Math.round(v)}</b>
      <Stars n={starsFor(w, v)} title={title || 'Ability ' + Math.round(v) + ' out of 100'} />
    </span>
  )
}
export const attributeGroups = (p) => Object.entries(GROUPS).filter(([g]) => g !== 'Goalkeeping' || p.pos === 'GK').sort(([a], [b]) => (p.pos === 'GK' ? (b === 'Goalkeeping') - (a === 'Goalkeeping') : 0))
export function Attributes({ p }) {
  const key = new Set(keyAttributes(p.pos))
  return (
    <div className={'attrgrid ' + (p.pos === 'GK' ? 'four' : '')}>
      {attributeGroups(p).map(([g, ids]) => (
        <div key={g}>
          <h3>{g}</h3>
          {ids.map((i) => (
            <div className={'attr ' + (key.has(i) ? 'key' : '')} key={i}>
              <span>{ATTR[i]}</span>
              <Meter v={p.a[i]} max={20} tone={grade(Math.round(p.a[i]))} />
              <b className={grade(Math.round(p.a[i]))}>{Math.round(p.a[i])}</b>
            </div>
          ))}
          {g === 'Physical' && p.pos !== 'GK' && <Places p={p} />}
          {g === 'Mental' && <PreferredRoles p={p} />}
        </div>
      ))}
    </div>
  )
}
// How comfortable a player is in a position: his own, one he also knows, one he can cover, or out of place
export const comfort = (p, slot) => {
  const f = fit(p, slot)
  return f === 1 ? 'own' : f >= 0.95 ? 'knows' : f >= 0.82 ? 'covers' : 'lost'
}
const SPOT = { ST: [50, 11], LW: [17, 23], RW: [83, 23], AM: [50, 32], CM: [50, 51], DM: [50, 69], LB: [17, 77], RB: [83, 77], CB: [50, 88] }
export function Places({ p }) {
  const list = places(p)
  return (
    <div className="places">
      <h3>Positions</h3>
      <div className="placemap" role="img" aria-label={'Plays ' + list.join(', ')}>
        {Object.entries(SPOT).map(([pos, [x, y]]) => (
          <span key={pos} className={comfort(p, pos)} style={{ left: x + '%', top: y + '%' }} title={pos + ': ' + Math.round(rate(p, pos)) + ' out of 100 there'}>
            {pos} <b>{Math.round(rate(p, pos))}</b>
          </span>
        ))}
      </div>
      <small className="placekey">
        <i className="own" /> Main <i className="knows" /> Also plays <i className="covers" /> Can cover
      </small>
    </div>
  )
}
// One table column per attribute, for squad lists
export const attributeCols = (group) => GROUPS[group].map((i) => [ATTR[i], [ATTR_SHORT[i], ATTR[i]], '40px', (p) => <b className={grade(Math.round(p.a[i]))}>{Math.round(p.a[i])}</b>, (p) => p.a[i], 'num'])
// The strip under the tactics board for the selected player
export function Inspect({ p, slot, open }) {
  if (!p) return null
  const pos = basePos(slot || p.pos),
    ids = [...new Set([...(pos === 'GK' ? [] : [A.sta]), ...keyAttributes(pos)])].slice(0, 8)
  return (
    <>
      <span className="inspecthead">
        <b>{p.name}</b>
        <small>
          Ability <b className={abilityGrade(ability(p))}>{level(p)}</b>
          {slot && !plays(p, pos) ? ' · ' + Math.round(rate(p, slot)) + ' as ' + slot : ''}
          {' · Plays ' + places(p).join(', ')}
        </small>
        {slot && <LikesLine p={p} slot={slot} />}
        <button type="button" className="link" onClick={open}>
          All attributes
        </button>
      </span>
      <span className="inspectlist">
        {ids.map((i) => (
          <span key={i}>
            {ATTR[i]} <b className={grade(Math.round(p.a[i]))}>{Math.round(p.a[i])}</b>
          </span>
        ))}
      </span>
    </>
  )
}
// Countries that appear as nationalities but have no national team in the game
const OTHER = { SLE: 'Sierra Leone', RUS: 'Russia', CGO: 'Congo', GUY: 'Guyana', GRN: 'Grenada', SKN: 'Saint Kitts and Nevis', LCA: 'Saint Lucia', VIN: 'Saint Vincent and the Grenadines', DMA: 'Dominica', ATG: 'Antigua and Barbuda', BRB: 'Barbados', BER: 'Bermuda', MSR: 'Montserrat', TCA: 'Turks and Caicos Islands', MTQ: 'Martinique', GLP: 'Guadeloupe', GUF: 'French Guiana', ARU: 'Aruba', STP: 'São Tomé and Príncipe', CTA: 'Central African Republic', CAF: 'Central African Republic', CHA: 'Chad', NIG: 'Niger', MAD: 'Madagascar', MWI: 'Malawi', LBR: 'Liberia', LBY: 'Libya', RWA: 'Rwanda', BDI: 'Burundi', ERI: 'Eritrea', ETH: 'Ethiopia', SOM: 'Somalia', SSD: 'South Sudan', LES: 'Lesotho', SWZ: 'Eswatini', BOT: 'Botswana', AFG: 'Afghanistan', BAN: 'Bangladesh', PAK: 'Pakistan', SRI: 'Sri Lanka', NEP: 'Nepal', SGP: 'Singapore', SIN: 'Singapore', MNG: 'Mongolia', YEM: 'Yemen', MYA: 'Myanmar', CAM: 'Cambodia', LAO: 'Laos', TPE: 'Chinese Taipei', COK: 'Cook Islands', BLZ: 'Belize', PUR: 'Puerto Rico', DJI: 'Djibouti', SEY: 'Seychelles', MRI: 'Mauritius', MNT: 'Montserrat' }
export const nationName = (code) => NATIONS.find((n) => n.code === code)?.name || OTHER[code] || code || '—'
const bright = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255
}
export const inkOn = (hex) => (bright(hex) > 0.58 ? '#0d1523' : '#ffffff')
// Bars and labels need enough contrast on dark panels.
export const visible = (hex) => (bright(hex) < 0.3 ? 'color-mix(in srgb, ' + hex + ' 62%, #ffffff)' : hex)
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')
const apart = (a, b) => {
  const x = parseInt(a.slice(1), 16),
    y = parseInt(b.slice(1), 16)
  return Math.hypot((x >> 16) - (y >> 16), ((x >> 8) & 255) - ((y >> 8) & 255), (x & 255) - (y & 255))
}
// Match colours. The away side changes when the first choices are too close together.
export function kits(home, away) {
  const h = home.colors || ['#5f7cab', '#ffffff'],
    a = away.colors || ['#d8dde8', '#26303f']
  const options = [a, [a[1], a[0]], ['#f1f4fa', '#1c2636'], ['#1c2636', '#f1f4fa']]
  const best = options.find((x) => apart(x[0], h[0]) > 120) || options[2]
  return [h, best]
}
// Checked badges from Wikimedia Commons. Every other team gets a neutral shield with its initials.
export function Crest({ club, cls = '' }) {
  const badge = badgeOf(club?.id)
  // Dark badges get a pale background so they can be seen on the panels.
  if (badge) return <img className={'crest ' + (badge[1] ? 'lit ' : '') + cls} alt="" src={resource('badges/' + badge[0])} />
  const [a, b] = club?.colors || ['#38465e', '#ffffff']
  return (
    <svg className={'crest shield ' + cls} viewBox="0 0 40 44" aria-hidden="true">
      <path d="M20 1.5 37 6v17c0 10-7.4 16.3-17 19.5C10.4 39.3 3 33 3 23V6z" fill={a} stroke={b} strokeWidth="2.2" />
      <text x="20" y="26" textAnchor="middle" fontSize={(club?.abbr || '').length > 2 ? 12 : 14} fontWeight="750" fill={inkOn(a)}>
        {club?.abbr || '?'}
      </text>
    </svg>
  )
}
// Free photos from Wikimedia Commons, then initials.
export const picture = (p) => {
  const free = photoOf(p.id)
  return { photo: !!free, src: free, snap: !!free }
}
export const Face = ({ p }) => <Photo p={{ id: p.id, name: p.name, ...picture(p) }} />
// Free photos have to name their author and licence next to the picture's page.
export function PhotoCredit({ id }) {
  const c = creditOf(id)
  if (!c) return null
  return (
    <small className="photocredit">
      Photo:{' '}
      <a href={c.page} target="_blank" rel="noreferrer">
        {c.by}
      </a>
      ,{' '}
      {c.terms ? (
        <a href={c.terms} target="_blank" rel="noreferrer">
          {c.licence}
        </a>
      ) : (
        c.licence
      )}
      , cropped
    </small>
  )
}
export const CompBadge = () => <Trophy />
export function Panel({ title, icon: Icon, side, children, cls = '' }) {
  return (
    <section className={'panel box ' + cls}>
      <div className="paneltop">
        <h2>
          {Icon && <Icon />}
          {title}
        </h2>
        {side}
      </div>
      {children}
    </section>
  )
}
export const Link = ({ children, onClick }) => (
  <button className="link" onClick={onClick}>
    {children}
  </button>
)
export function Tabs({ list, value, set, label = 'View' }) {
  return (
    <div className="mailfilters tabs" role="tablist" aria-label={label}>
      {list.map((t) => {
        const [key, text] = Array.isArray(t) ? t : [t, t]
        return (
          <button key={key} role="tab" aria-selected={key === value} className={key === value ? 'selected' : ''} onClick={() => set(key)}>
            {text}
          </button>
        )
      })}
    </div>
  )
}
export function Choice({ label, value, options, set, disabled }) {
  return (
    <label className="choice">
      {label && <span>{label}</span>}
      <select value={value ?? ''} disabled={disabled} onChange={(e) => set(e.target.value)}>
        {options.map((o) => {
          const [key, text] = Array.isArray(o) ? o : [o, o]
          return (
            <option key={key} value={key}>
              {text}
            </option>
          )
        })}
      </select>
      <ChevronDown />
    </label>
  )
}
// Sortable data list. Columns: [key, label, width, render, sortValue, className]
export function List({ cols, rows, open, sort: first = null, empty = 'Nothing to show yet.', min = 640, id = (r) => r.id, mark, limit = 0 }) {
  const [sort, setSort] = useState(first),
    [more, setMore] = useState(limit)
  const list = useMemo(() => {
    if (!sort) return rows
    const col = cols.find((c) => c[0] === sort[0])
    if (!col?.[4]) return rows
    const get = col[4]
    return [...rows].sort((a, b) => {
      const x = get(a),
        y = get(b)
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1
      return (x < y ? -1 : x > y ? 1 : 0) * sort[1]
    })
  }, [rows, sort])
  // Narrow screens drop the optional columns and tighten the first ones.
  const narrow = (name) => cols.filter((c) => !c[5]?.includes('opt')).map((c) => c[6] || c[2].replace(/minmax\((\d+)px/, (_, n) => 'minmax(' + Math.min(name, n) + 'px')),
    width = (list) => list.reduce((a, c) => a + (+c.match(/(\d+)px/)?.[1] || 70) + 7, 19),
    sideways = width(narrow(84)) > 392,
    slim = narrow(sideways ? 132 : 84)
  const style = { '--cols': cols.map((c) => c[2]).join(' '), '--min': min + 'px', '--slim': slim.join(' '), '--slimmin': width(slim) + 'px' }
  const shown = limit ? list.slice(0, more) : list
  return (
    <div className={'listscroll' + (sideways ? ' sideways' : '')}>
      <div className="grow rowlabels" style={style}>
        {cols.map(([key, names, , , by, cls]) => {
          // A label can be [short, full]
          const [label, full] = Array.isArray(names) ? names : [names, names]
          return by ? (
            <button key={key} className={cls || ''} onClick={() => setSort(sort?.[0] === key ? [key, -sort[1]] : [key, cls?.includes('num') ? -1 : 1])} aria-label={'Sort by ' + full} title={full === label ? undefined : full}>
              {label}
              {sort?.[0] === key && (sort[1] > 0 ? <ChevronUp /> : <ChevronDown />)}
            </button>
          ) : (
            <span key={key} className={cls || ''}>
              {label}
            </span>
          )
        })}
      </div>
      {shown.map((r, i) => {
        const cells = cols.map(([key, , , render, , cls]) => (
          <span key={key} className={cls || ''}>
            {render(r, i)}
          </span>
        ))
        return open ? (
          <div key={id(r)} role="button" tabIndex={0} className={'grow ' + (mark?.(r, i) || '')} style={style} onClick={() => open(r)} onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open(r))}>
            {cells}
          </div>
        ) : (
          <div key={id(r)} className={'grow flat ' + (mark?.(r, i) || '')} style={style}>
            {cells}
          </div>
        )
      })}
      {!list.length && <p className="empty">{empty}</p>}
      {limit > 0 && list.length > more && (
        <button className="bare morerows" onClick={() => setMore(more + limit)}>
          Show more ({list.length - more})
        </button>
      )}
    </div>
  )
}
export function Stars({ n, title }) {
  return (
    <span className="stars" title={title || n + ' of 5 stars'} aria-label={n + ' of 5 stars'}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={n >= i ? 'on' : n >= i - 0.5 ? 'half' : ''}>
          <Star />
        </i>
      ))}
    </span>
  )
}
export const starsFor = (w, v) => stars(v, w.me.club ? power(w, w.me.club) : 70)
// Estimated potential is a range. It never reads lower than what the player already shows.
export const potentialOf = (s) => Math.max(s.mid, (s.pot[0] + s.pot[1]) / 2)
export function Meter({ v, max = 100, tone, label }) {
  const p = Math.max(0, Math.min(100, (v / max) * 100))
  return (
    <span className={'gauge ' + (tone || (p >= 62 ? 'good' : p >= 38 ? 'mid' : 'low'))} title={label} aria-hidden={!label}>
      <i style={{ width: p + '%' }} />
    </span>
  )
}
export function Fit({ p }) {
  const v = Math.round(p.fit)
  return (
    <span className={'fitcell ' + (v < 65 ? 'low' : v < 80 ? 'mid' : 'good')} title={v + '% condition'}>
      <Meter v={v} tone={v < 65 ? 'low' : v < 80 ? 'mid' : 'good'} />
      {v}%
    </span>
  )
}
// Lists on a phone show the face instead of the word.
export function Mood({ v }) {
  const [tone, Icon] = v >= 58 ? ['good', Smile] : v >= 46 ? ['mid', Meh] : ['low', Frown]
  return (
    <span className={'mood ' + tone} title={word(v)}>
      <Icon aria-hidden="true" />
      <span>{word(v)}</span>
    </span>
  )
}
export const average = (s) => (s?.rn ? (s.rt / s.rn).toFixed(2) : '—')
export const age = (w, p) => ageOn(p.born, w.date)

export function status(w, p) {
  if (p.inj) return { key: 'inj', icon: HeartPulse, text: p.inj.t + ' • back ' + dayText(p.inj.until), short: 'Injured' }
  if (p.ban) return { key: 'ban', icon: Ban, text: 'Suspended for ' + bans(p).map((b) => b.n + { lg: ' league ', eur: ' European ', dom: ' domestic ' }[b.k] + (b.n === 1 ? 'match' : 'matches')).join(' and '), short: 'Suspended' }
  if (p.away) return { key: 'away', icon: Plane, text: 'With ' + nationName(p.away), short: 'On duty' }
  if (p.loan) return { key: 'loan', icon: ArrowRightLeft, text: 'On loan at ' + w.clubs[p.loan.to]?.name, short: 'On loan' }
  return null
}
export function Status({ w, p }) {
  const s = status(w, p)
  if (!s) return null
  const Icon = s.icon
  return (
    <span className={'flag ' + s.key} title={s.text}>
      <Icon />
      {s.short}
    </span>
  )
}
// Shape expected by the shared match and tactics components
export function view(w, p, comp) {
  if (!p) return null
  // A suspension only counts in the competitions it covers, and club commitments do not affect a national squad.
  const out = p.inj ? 'Injured' : banned(p, comp) ? 'Suspended' : p.away && !comp?.startsWith('nat') ? 'On duty' : ''
  return { id: p.id, name: p.name, short: p.short, num: p.num ?? '–', pos: p.pos, alt: p.alt, places: places(p).join('/'), ...picture(p), fitness: Math.round(p.fit), stamina: p.a ? Math.round(p.a[A.sta]) : null, injured: !!p.inj, rating: null, out: !!out, note: out }
}
export const contractText = (w, p) => (p.con ? (daysBetween(w.date, p.con.end) < 365 ? 'Ends ' + dayText(p.con.end, true) : p.con.end.slice(0, 4)) : '—')
export const level = (p) => Math.round(ability(p))
export const Fact = ({ label, children, tone }) => (
  <div className="fact">
    <small>{label}</small>
    <b className={tone || ''}>{children}</b>
  </div>
)
