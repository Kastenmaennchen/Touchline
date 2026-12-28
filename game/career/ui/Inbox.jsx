import React, { useEffect, useState } from 'react'
import { Mail, Landmark, ArrowLeftRight, HeartPulse, Dumbbell, User, FileSignature, Ban, Newspaper, Trophy, Binoculars, GraduationCap, Briefcase, CheckCheck, ArrowRight } from 'lucide-react'
import { useGame } from './game-context'
import { Crest, Face, Tabs, level, age } from './parts'
import { dayText, longDay, money, millions, fromEuros, withThe } from '../core/util'
import { respondOffer, asking } from '../core/market'
import { acceptJob, chance } from '../core/board'
import { canChat, chat, PLAYING, squadRole } from '../core/people'
import { valueOf } from '../core/players'
import { unread } from '../core/inbox'
import { compName } from '../core/competitions'
import { Report } from './Scout'

const icons = { board: [Landmark, 0], transfer: [ArrowLeftRight, 1], medical: [HeartPulse, 6], training: [Dumbbell, 2], player: [User, 2], contract: [FileSignature, 3], ban: [Ban, 6], news: [Newspaper, 4], cup: [Trophy, 3], scout: [Binoculars, 1], youth: [GraduationCap, 1], job: [Briefcase, 0], club: [Mail, 0], opponent: [Binoculars, 6] }
const Icon = ({ m }) => {
  const [I, shade] = icons[m.k] || icons.club
  return (
    <span className={'mailIcon shade' + shade}>
      <I />
    </span>
  )
}
export function MailRow({ m, open }) {
  return (
    <button className={'mailRow ' + (m.read ? 'read' : '')} onClick={open}>
      <Icon m={m} />
      <div>
        <strong>{m.title}</strong>
        <small>{m.from}</small>
      </div>
      <small>{dayText(m.d)}</small>
      <i>{!m.read && <span className="hidden">Unread</span>}</i>
    </button>
  )
}
const LABEL = { schedule: 'Schedule', board: 'Board', squad: 'Squad', transfers: 'Transfers', tactics: 'Tactics', training: 'Training', youth: 'Youth Academy', competitions: 'Competitions', nation: 'National Team', jobs: 'Jobs' }
export default function Inbox() {
  const { w, arg, go, act } = useGame()
  const [id, focus] = useState(arg || w.inbox[0]?.id),
    [filter, setFilter] = useState('All mail')
  const m = w.inbox.find((x) => x.id === id) || w.inbox[0]
  useEffect(() => {
    if (arg) focus(arg)
  }, [arg])
  useEffect(() => {
    if (m && !m.read)
      act(() => {
        m.read = true
      })
  }, [m?.id])
  const list = w.inbox.filter((x) => (filter === 'Unread' ? !x.read || x.id === m?.id : filter === 'Decisions' ? x.act && !x.act.done : true))
  return (
    <div className="inboxgrid">
      <section className="panel letters">
        <div className="mailfilters">
          <Tabs list={['All mail', ['Unread', 'Unread (' + unread(w) + ')'], 'Decisions']} value={filter} set={setFilter} label="Mail filter" />
          <button className="iconbtn" title="Mark all as read" aria-label="Mark all as read" onClick={() => act(() => w.inbox.forEach((x) => (x.read = true)))}>
            <CheckCheck />
          </button>
        </div>
        <div className="mailscroll">
          {list.slice(0, 120).map((x) => (
            <div className={x.id === m?.id ? 'currentmail' : ''} key={x.id}>
              <MailRow m={x} open={() => focus(x.id)} />
            </div>
          ))}
          {!list.length && <p>{filter === 'Decisions' ? 'No decisions are waiting.' : 'No mail here.'}</p>}
        </div>
      </section>
      {m ? (
        <section className="panel letter" key={m.id}>
          <Icon m={m} />
          <h2>{m.title}</h2>
          <small>
            {m.from} · {longDay(m.d)}
          </small>
          {m.rep ? (
            <Report r={m.rep} />
          ) : (
            <>
              <p>{m.text}</p>
              {m.act && <Decision m={m} />}
              <Subject m={m} />
            </>
          )}
          {m.link && LABEL[m.link] && (
            <button className="primary" onClick={() => go(m.link)}>
              Open {LABEL[m.link]}
              <ArrowRight />
            </button>
          )}
        </section>
      ) : (
        <section className="panel letter">
          <p>No messages yet.</p>
        </section>
      )}
    </div>
  )
}
function Subject({ m }) {
  const { w, player, club } = useGame(),
    p = w.players[m.player],
    c = !p && m.club ? w.clubs[m.club] : null
  if (p)
    return (
      <button className="subject" onClick={() => player(p.id)}>
        <Face p={p} />
        <span>
          <b>{p.name}</b>
          <small>
            {p.pos} · Age {age(w, p)} · Ability {level(p)}
          </small>
        </span>
        <ArrowRight />
      </button>
    )
  if (c)
    return (
      <button className="subject" onClick={() => club(c.id)}>
        <Crest club={c} />
        <span>
          <b>{c.name}</b>
          <small>{c.league ? compName(w, c.league) : 'Outside the main leagues'}</small>
        </span>
        <ArrowRight />
      </button>
    )
  return null
}
const outcome = { accept: 'You accepted.', reject: 'You turned this down.', ask: 'You asked for more.', promise: 'You promised him more minutes.', no: 'You told him he has to earn his place.' }
function Decision({ m }) {
  const { w, act, go } = useGame(),
    a = m.act,
    p = w.players[a.p]
  const [fee, setFee] = useState(() => (a.k === 'offer' && p ? millions(Math.max(a.amount * 1.12, valueOf(p, w.date))) : 0))
  if (a.done) return <p className="decided">{outcome[a.done] || 'Decision made.'}</p>
  if (a.k === 'offer') {
    if (!p || p.club !== w.me.club) return <p className="decided">This offer is no longer active.</p>
    const c = w.clubs[a.club]
    return (
      <div className="decision">
        <div className="factrow">
          <div className="fact">
            <small>Offer</small>
            <b>{a.type === 'loan' ? 'Loan, ' + Math.round(a.split * 100) + '% of wages' : money(a.amount)}</b>
          </div>
          <div className="fact">
            <small>Our valuation</small>
            <b>{money(valueOf(p, w.date))}</b>
          </div>
          <div className="fact">
            <small>Role</small>
            <b>{PLAYING[squadRole(w, p)]}</b>
          </div>
        </div>
        <div className="dialogactions left">
          <button className="primary" onClick={() => act(() => respondOffer(w, m, 'accept'))}>
            Accept {a.type === 'loan' ? 'loan' : money(a.amount)}
          </button>
          <button className="control" onClick={() => act(() => respondOffer(w, m, 'reject'))}>
            Reject
          </button>
        </div>
        {a.type !== 'loan' && (
          <label className="counter">
            Ask {c.name} for €
            <input type="number" min="0.1" step="0.1" value={fee} onChange={(e) => setFee(e.target.value)} aria-label="Asking price in millions" />
            million
            <button className="control" disabled={!(fee > 0)} onClick={() => act(() => respondOffer(w, m, 'ask', fromEuros(fee * 1e6, asking(w, p))))}>
              Send
            </button>
            <small>They may walk away. A fair price is about {money(asking(w, p))}.</small>
          </label>
        )}
      </div>
    )
  }
  if (a.k === 'minutes') {
    if (!p || p.club !== w.me.club) return <p className="decided">He is no longer at the club.</p>
    const wait = !canChat(w, p)
    return (
      <div className="decision">
        <div className="dialogactions left">
          <button
            className="primary"
            disabled={wait}
            onClick={() =>
              act(() => {
                a.done = 'promise'
                return chat(w, p.id, 'minutes')
              })
            }
          >
            Promise more minutes
          </button>
          <button
            className="control"
            onClick={() =>
              act(() => {
                a.done = 'no'
                p.mor = Math.max(0, p.mor - 6)
                p.rel = Math.max(0, p.rel - 4)
                return { ok: false, text: p.short + ' is disappointed but understands your position.' }
              })
            }
          >
            He must earn his place
          </button>
        </div>
        {wait && <small>You spoke to him in the last two weeks, so a promise will not carry weight yet.</small>}
      </div>
    )
  }
  if (a.k === 'job') {
    const c = w.clubs[a.club],
      open = (w.jobs || []).some((j) => j.club === a.club && j.open)
    if (!open || a.until < w.date) return <p className="decided">The offer has expired.</p>
    return (
      <div className="decision">
        <p>
          {c.name} play in {c.league ? withThe(compName(w, c.league)) : 'the lower leagues'}. Transfer budget {money(c.tb)}. Your chance of being offered this job was {chance(w, c)}%.
        </p>
        <div className="dialogactions left">
          <button
            className="primary"
            onClick={() => {
              const r = act(() => acceptJob(w, a.club))
              if (r.ok) go('Home')
            }}
          >
            {w.me.club ? 'Leave ' + w.clubs[w.me.club].name + ' and accept' : 'Accept the job'}
          </button>
          <button className="control" onClick={() => act(() => ((a.done = 'reject'), (w.jobs = w.jobs.map((j) => (j.club === a.club ? { ...j, open: false, tried: true } : j))), { text: 'You turned down ' + c.name + '.' }))}>
            Decline
          </button>
        </div>
      </div>
    )
  }
  return null
}
