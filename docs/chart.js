// The strip under a room's replay: what the physics measured, against time. Drag it to scrub.
import { reading } from './diagnose.js'
const HIGH = 40 // cm, top of the strip
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const line = (points, name) => `<path class="${name}" d="M${points.join('L')}"/>`

export function strip(r, onscrub) {
  const n = r.n, every = Math.max(1, Math.floor(n / 500)), up = [], off = []
  for (let f = 0; f < n; f += every) { const q = reading(r, f), x = (f / (n - 1) * 1000).toFixed(1), y = v => (100 - Math.min(HIGH, Math.max(0, v * 100)) / HIGH * 100).toFixed(2); up.push(`${x} ${y(q.block[2] - 0.022)}`); off.push(`${x} ${y(q.gap)}`) }
  const at = f => `${Math.min(100, f / (n - 1) * 100)}%`
  const marks = [...r.steps.filter(s => s.event).map(s => ({ at: s.at, kind: 'event', title: s.text })), ...(r.cause ? [{ at: r.cause.at, kind: 'fatal', title: r.cause.text }] : [])]
    .map(m => { const e = el('i', { className: m.kind, title: m.title }); e.style.left = at(m.at); return e })
  const head = el('b', {}), range = el('input', { type: 'range', min: 0, max: n - 1, value: 0, oninput: () => onscrub(+range.value) }); range.setAttribute('aria-label', 'Moment in the replay')
  const plot = el('div', { className: 'plot' }); plot.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="rule" d="M0 25H1000M0 50H1000M0 75H1000"/>${line(off, 'off')}${line(up, 'up')}</svg>`
  plot.append(...marks, head, range)
  const height = el('span', { className: 'up' }), side = el('span', { className: 'off' }), time = el('span', {})
  const box = el('div', { className: 'strip' }, plot, el('p', {}, height, side, time))
  let shown = -1
  return { box, show(f) {
    f = Math.max(0, Math.min(n - 1, Math.round(f))); if (f === shown) return; shown = f
    const q = reading(r, f); head.style.left = at(f); if (document.activeElement !== range || +range.value !== f) range.value = f
    height.textContent = `Block ${Math.max(0, (q.block[2] - 0.022) * 100).toFixed(1)} cm up`; side.textContent = `${(q.gap * 100).toFixed(1)} cm from the cup, sideways`; time.textContent = `${(f / 25).toFixed(1)} s`
    range.setAttribute('aria-valuetext', `${time.textContent}. ${height.textContent}, ${side.textContent}`)
  } }
}
