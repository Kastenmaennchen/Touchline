// Messages are plain data. "act" describes a decision that the inbox can offer.
export function mail(w, m) {
  const item = { id: w.nextMail++, d: w.date, k: m.k || 'club', from: m.from || 'Assistant', title: m.title, text: m.text, read: false, ...(m.player ? { player: m.player } : {}), ...(m.club ? { club: m.club } : {}), ...(m.act ? { act: m.act } : {}), ...(m.link ? { link: m.link } : {}), ...(m.urgent ? { urgent: true } : {}), ...(m.rep ? { rep: m.rep } : {}) }
  w.inbox.unshift(item)
  if (w.inbox.length > 260) w.inbox = w.inbox.filter((x, i) => i < 220 || (x.act && !x.act.done))
  return item
}
export const unread = (w) => w.inbox.filter((m) => !m.read).length
export const pending = (w) => w.inbox.filter((m) => m.act && !m.act.done)
