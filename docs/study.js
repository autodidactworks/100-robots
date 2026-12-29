// Draws the feedback study from study.json. Every dot is one chat.
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const average = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length)
export async function show(section) {
  const s = await fetch(new URL('study.json', import.meta.url)).then(r => r.json())
  const row = (name, note, scores) => {
    const track = el('div', { className: 'track' }), at = {}
    scores.forEach((v, i) => { const pile = at[Math.round(v / 2.5)] = (at[Math.round(v / 2.5)] ?? -1) + 1, d = el('i', { title: `Chat ${i + 1}: ${v} of 100` }); d.style.cssText = `left:${v}%;top:calc(50% + ${(pile % 2 ? 1 : -1) * Math.ceil(pile / 2) * 8}px)`; track.append(d) })
    const m = el('b'); m.style.left = `${average(scores)}%`; track.append(m)
    track.setAttribute('role', 'img'); track.setAttribute('aria-label', `${name}: ${[...scores].sort((a, b) => a - b).join(', ')} of 100. Average ${average(scores)}`)
    return el('div', { className: 'line' }, el('div', { className: 'name' }, name, el('small', { textContent: note })), track, el('em', { textContent: String(average(scores)) }))
  }
  section.querySelector('#study-lead').replaceChildren(...s.lead.map(t => el('p', { textContent: t })))
  section.querySelector('#study-how').replaceChildren(...s.how.map(t => el('p', { textContent: t })), el('p', { className: 'files' }, ...[['study-plan.txt', 'The plan'], ['study.json', 'All scores'], ['study-programs.json', 'Every program and note']].map(([f, t]) => el('a', { href: new URL(f, import.meta.url).href, target: '_blank', textContent: t }))))
  section.querySelector('#study-chart').replaceChildren(...s.models.map(m => el('div', { className: 'panel' }, el('h3', { textContent: m.name }),
    row('First answer', 'before any feedback', m.first), ...s.levels.map(l => row(l.name, l.note, m.final[l.id])),
    el('div', { className: 'line axis' }, el('span'), el('div', {}, ...[0, 25, 50, 75, 100].map(v => el('span', { textContent: v }))), el('em', { textContent: 'average' })))))
  section.hidden = false
}
