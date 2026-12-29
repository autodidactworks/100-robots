// The page: loads the physics, hands out rooms to the workers, keeps score, shows it.
import { PROMPT, failureNote, stepNote } from './prompt.js'
import { CAUSES, tally } from './diagnose.js'
import { STRESS, jobOf, interval, compare } from './tests.js'
import { strip } from './chart.js'

const $ = id => document.getElementById(id), file = name => new URL(name, import.meta.url)
const calmEyes = matchMedia('(prefers-reduced-motion: reduce)').matches
const phone = matchMedia('(max-width: 880px)').matches || matchMedia('(pointer: coarse)').matches
const EXAMPLES = {
  'first-try': { by: 'Gemini 3.1 Flash-Lite, first try', about: 'An AI’s first answer: Gemini 3.1 Flash-Lite, 29 December 2026, from an earlier wording of this prompt. With no trouble it passes all 100 rooms. With trouble it passes 29, and still says done in every one.' },
  'second-try': { by: 'Gemini 3.1 Flash-Lite, second try', about: 'The same AI after it was shown four failures. This version looks before it says done.' },
  careful: { by: 'The careful one', about: 'Written with Claude and full knowledge of this simulator, not from the prompt. It checks after every move and says done only when it is.' },
  own: { by: '', about: 'Copy the prompt into any AI and paste its answer here.' },
}
const store = { get: k => { try { return localStorage.getItem('robots.' + k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem('robots.' + k, v) } catch {} } }

let stage = null, crew = [], rooms = Array(100).fill(null), run = null, runs = 0, tab = 'first-try', chosen = null
let fedBack = null // the run whose failures were copied for the AI
let past = [], reel = null, chart = null
let clock = 0, rate = 50, starts = Array(100).fill(0), roomClock = 0, seen = true
const texts = { own: store.get('own') ?? '' }

// ---------- small helpers

const toast = text => { if ($('sheet').open) { $('shot-note').textContent = text; return } $('toast').textContent = text; $('toast').classList.add('up'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('up'), 2600) }
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); return toast(done) } catch {}
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select()
  const ok = document.execCommand('copy'); t.remove(); toast(ok ? done : 'Copying was blocked by the browser')
}
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const status = text => { if ($('status').textContent !== text) $('status').textContent = text }
function problem(text, line) {
  $('problem').hidden = !text; $('problem').textContent = text ?? ''
  if (line > 0) { // show the line
    const t = $('source'), rows = t.value.split('\n'), at = rows.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0)
    if (rows[line - 1] !== undefined) { t.focus({ preventScroll: true }); t.setSelectionRange(at, at + rows[line - 1].length); t.scrollTop = Math.max(0, (line - 4) * 22) }
  }
}
/** Takes the program out of an AI's whole answer: the last code block if there is one. */
export function clean(text) {
  const blocks = [...text.matchAll(/^[ \t]*```[^\n]*\n([\s\S]*?)^[ \t]*```/gm)].map(m => m[1])
  let code = blocks.findLast(b => /function\s*\*\s*program\b|\bprogram\s*=/.test(b)) ?? blocks.findLast(b => /\bprogram\b/.test(b))
  if (!code) { // no closed code block: drop the sentences before and after the code
    const lines = text.split('\n'), from = lines.findIndex(l => /^\s*(export |async )?(function\b|const |let |var |class |\/\/|\/\*|['"]use strict)/.test(l))
    if (from > 0 && lines.slice(0, from).some(l => l.trim())) lines.splice(0, from)
    while (lines.length > 1 && !/[;{}=)]|^\s*(\/\/|\*)/.test(lines.at(-1))) lines.pop()
    code = lines.join('\n')
  }
  return code.replace(/^(\s*)export\s+(default\s+)?(?=function|const|let|var)/gm, '$1')
}

// ---------- loading

async function bytes(name, tell) {
  const r = await fetch(file(name))
  if (!r.ok) throw new Error(`${name} did not load (${r.status})`)
  if (!tell || !r.body) return r.arrayBuffer()
  const got = [], reader = r.body.getReader(); let n = 0
  for (;;) { const { done, value } = await reader.read(); if (done) break; got.push(value); tell(n += value.length) }
  return new Blob(got).arrayBuffer()
}

/** Packed numbers travel as base64 in JSON, because some hosts refuse unknown binary files. */
async function packed(name) { const t = atob((await fetch(file(name)).then(r => { if (!r.ok) throw new Error(`${name} did not load (${r.status})`); return r.json() })).base64); return Uint8Array.from(t, c => c.charCodeAt(0)).buffer }

/** The frame that pasted programs run in. It has its own origin and a policy without network. */
function sandbox(runner, ports) {
  return new Promise((yes, no) => {
    const f = el('iframe', { src: file('sandbox.html').href, title: 'Program sandbox', tabIndex: -1 })
    f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'
    const t = setTimeout(() => no(new Error('the sandbox did not open')), 20000)
    addEventListener('message', function ready(e) {
      if (e.source !== f.contentWindow || e.data !== 'sandbox ready') return
      removeEventListener('message', ready); clearTimeout(t)
      f.contentWindow.postMessage({ runner, ports }, '*', ports); yes(f)
    })
    document.body.append(f)
  })
}

const supply = () => Promise.all([
  bytes('mujoco.wasm', n => { if (!run) status(`Loading the physics, ${(n / 1e6).toFixed(1)} MB`) }).then(b => WebAssembly.compile(b)),
  packed('parts.json'), fetch(file('runner.js')).then(r => r.text()),
])
async function hire(supplies) {
  const cores = navigator.hardwareConcurrency || 4
  const count = Math.max(2, Math.min(phone ? 4 : 8, cores > 4 ? cores - 1 : cores))
  const [wasm, parts, runner] = await supplies
  if (!run) status('Building the robots')
  const channels = Array.from({ length: count }, () => new MessageChannel())
  await sandbox(runner, channels.map(c => c.port2))
  await new Promise((yes, no) => {
    // One worker first. The browser compiles the physics as it is used, and on a first visit seven workers
    // doing that at once took 12 seconds on a laptop. One alone takes 1.5, and the others then start from its work.
    let dead = 0
    const waiting = channels.map(c => c.port1), rest = () => { for (const p of waiting.splice(0)) add(p) }
    const add = port1 => {
      const w = new Worker(file('physics.js'), { type: 'module' }), me = { w, busy: false, room: null, since: 0 }
      const lost = text => { me.gone = true; rest(); if (crew.includes(me)) return dismiss(me); if (++dead === count) no(new Error(text)) }
      w.onerror = e => { e.preventDefault(); lost(e.message || 'the physics worker did not start') }
      w.onmessage = ({ data }) => {
        if (data.type === 'loaded') { crew.push(me); yes(); feed(); return rest() } // start with the first arm that is ready
        if (data.type === 'dead') return lost(data.message)
        me.busy = false; if (me.gone) return
        if (run && data.run === run.id) data.type === 'room' ? arrive(data) : broken(data)
        feed()
      }
      w.postMessage({ type: 'load', wasm, parts, host: port1 }, [port1])
    }
    add(waiting.shift())
  })
}

// ---------- running

function start({ source, by, set = 0, trouble = true, check = false }) {
  problem(); endReel(); choose(null); performance.mark('run')
  run = { id: ++runs, source, by, set, trouble, check, queue: Array.from({ length: 100 }, (_, i) => i), back: 0, frozen: 0, begun: performance.now(), took: 0, late: !crew.length }
  rooms = Array(100).fill(null); starts.fill(0); clock = 0; rate = 50
  tidy(); $('stop').hidden = false
  if (stage) stage.order = i => jobOf(i, trouble).place
  $('map').classList.toggle('rows', trouble === 'stress')
  crew.forEach(c => c.w.postMessage({ type: 'run', run: run.id }))
  stage?.look('all'); paintMap(); $('skip').hidden = calmEyes; score(); feed()
}
/** The page opens with a recording, so there is something to see while the physics loads. Everything below the picture works on it too. */
let noPhysics = false
const tape = n => Promise.all([import('./tape.js'), fetch(file(`tape-${n}.json`)).then(r => { if (!r.ok) throw new Error('no recording'); return r.json() })]).then(([m, data]) => m.read(data))
async function playTape(opening) {
  const more = opening.then(() => tape(2)); more.catch(() => {})
  const first = await opening; if (run) return
  const me = run = { id: ++runs, tape: true, by: EXAMPLES['first-try'].by, source: texts['first-try'], set: 0, trouble: true, queue: [], back: 0, endBy: 12 }
  const put = list => { for (const r of list) { r.n = r.film.length / 126; r.state = r.ok ? 'ok' : r.said ? 'lied' : 'failed'; rooms[r.room] = r; starts[r.room] = Math.max(clock, r.room * 4); me.back++ } }
  clock = 0; rate = 50; put(first); tidy(); $('skip').hidden = false; stage?.look('all'); performance.mark('moving'); score()
  try { const list = await more; if (run === me) { put(list); if (me.skip) toEnd() } } catch { if (run === me) { run = null; rooms = Array(100).fill(null); paintMap(); score(); status(crew.length ? 'Ready' : 'Loading the physics'); $('skip').hidden = true } }
}
/** Puts away everything that belongs to a finished run. */
function tidy() { for (const id of ['next', 'next-note', 'replay', 'why', 'live', 'causes', 'sure', 'stress']) $(id).hidden = true }
/** A worker that died (a phone short of memory, say) leaves its room to the others. */
function dismiss(c) {
  c.w.terminate(); c.gone = true; crew = crew.filter(o => o !== c)
  if (c.busy && run && c.run === run.id) run.queue.unshift(c.room)
  crew.length || run?.tape ? feed() : (broken({ message: 'The physics stopped. Reload the page to go on.' }), $('run').disabled = $('check').disabled = true)
}
setInterval(() => { if (!document.hidden) for (const c of crew) if (c.busy && performance.now() - c.since > 60000) dismiss(c) }, 5000)
function feed() {
  if (!run) return
  for (const c of crew) if (!c.busy && run.queue.length) { if (run.late) { run.late = false; run.begun = performance.now() } c.busy = true; c.run = run.id; c.room = run.queue.shift(); c.since = performance.now(); c.w.postMessage({ type: 'room', run: run.id, set: run.set, source: run.source, ...jobOf(c.room, run.trouble) }) }
}
const kind = error => error.replace(/-?\d[\d.]*(?!\d*\))/g, '#').replace(/-?\d[\d.]*\)/g, '#)')
function arrive(r) { 
  r.n = r.film.length / 126; r.state = r.ok ? 'ok' : r.said ? 'lied' : 'failed'
  rooms[r.room] = r; starts[r.room] = clock
  if (r.frozen && ++run.frozen === 4) return broken({ message: 'The program froze in four rooms, so the run was stopped. Look for a loop that never moves the arm.' })
  // The same mistake before the first move, ten rooms in a row: no need to run the other ninety.
  const first = rooms.filter(Boolean)
  if (first.length === 10 && r.error && first.every(q => kind(q.error) === kind(r.error) && !q.steps.length)) return broken({ message: `${/^(moveTo|robot)/.test(r.error) ? r.error : r.error[0].toUpperCase() + r.error.slice(1)}.` })
  if (first.length === 8 && first.every(q => q.error.startsWith('ran out of time'))) return broken({ message: 'The first eight robots all used up their two minutes, so the run was stopped. Look for a loop that never ends.' })
  if (++run.back === 100) { run.took = performance.now() - run.begun; $('stop').hidden = true; if (calmEyes) toEnd() }
}
function broken({ message, line, sandbox }) {
  runs++; crew.forEach(c => c.w.postMessage({ type: 'run', run: runs })) // stops what is still going
  run = null; rooms = Array(100).fill(null); endReel(); choose(null); stage?.look('near'); tidy(); paintMap(); score()
  $('skip').hidden = $('stop').hidden = true
  problem(sandbox || line === undefined || !(line > 0) ? message : `Line ${line}: ${message}`, line)
  status('Stopped, no score'); $('problem').scrollIntoView({ block: 'center' })
}
const over = i => rooms[i] && clock - starts[i] >= rooms[i].n - 1
const finished = () => run && run.back === 100 && rooms.every((_, i) => over(i))
function toEnd() { clock = Math.max(...rooms.map((r, i) => r ? starts[i] + r.n + 10 : 0)); score(); paintMap() }

function score() {
  let said = 0, did = 0, ended = 0
  rooms.forEach((r, i) => { if (over(i)) { ended++; said += r.said; did += r.ok } })
  $('said').textContent = said; $('did').textContent = did
  if (!run) return
  const what = run.check ? 'The plain program, no trouble' : run.by || 'Your code'
  if (run.late) return status('Loading the physics. Your run starts by itself')
  if (ended < 100) return status(`${run.tape ? 'Recording: ' : ''}${what}${run.tape ? '.' : ':'} ${ended} of 100 rooms finished`)
  status(run.tape ? `Recording: ${what}${noPhysics ? '' : crew.length ? '. Your browser can run the same 100 rooms live' : '. The live physics is still loading'}` : `${what}. 100 rooms in ${(run.took / 1000).toFixed(1)} seconds`)
  if (!run.shown) {
    run.shown = true; $('announce').textContent = `${what}: ${said} of 100 say it’s done, ${did} did it.`; $('skip').hidden = true; $('replay').hidden = calmEyes || !stage
    $('live').hidden = !run.tape
    const bad = 100 - did, errors = {}
    for (const r of rooms) if (r.error) (errors[kind(r.error)] ??= []).push(r.error)
    const [top] = Object.entries(errors).sort((a, b) => b[1].length - a[1].length)
    if (top) problem(`${top[1].length} ${top[1].length === 1 ? 'room' : 'rooms'} ended early${new Set(top[1]).size > 1 ? ', for example' : ''}: ${top[1][0]}.`)
    findings(did)
    $('next').hidden = false; $('why').hidden = !bad; $('copy-failures').hidden = $('next-note').hidden = !bad || run.check
    $('picture').hidden = !stage || run.check
  }
}

// ---------- what the run says

/** Why rooms failed, how sure the score is, and how it compares with the run before. */
function findings(did) {
  const causes = tally(rooms), most = causes[0]?.[1]
  $('causes').hidden = !causes.length
  $('cause-list').replaceChildren(...causes.map(([c, n]) => {
    const mine = rooms.filter(r => r.cause?.cause === c); let k = -1
    const b = el('button', { type: 'button', title: 'Show me one', onclick: () => { const r = mine[k = (k + 1) % mine.length]; endReel(); choose(r.room, r.cause.at - 45); if (innerWidth <= 880) $('room').scrollIntoView() } }, el('i', {}), el('span', { textContent: CAUSES[c] }), el('b', { textContent: n }))
    b.firstChild.style.width = `${n / most * 100}%`
    return el('li', {}, b)
  }))
  if (run.trouble === 'stress') {
    $('stress').hidden = false
    $('stress-list').replaceChildren(...STRESS.map(({ name }, k) => {
      const ok = rooms.slice(k * 20, k * 20 + 20).filter(r => r.ok).length, li = el('li', {}, el('span', { textContent: name }), el('i', {}, el('u', {})), el('b', { textContent: `${ok} of 20` }))
      li.querySelector('u').style.width = `${ok * 5}%`; return li
    }).reverse()) // top to bottom as in the map
  }
  const test = run.trouble === 'stress' ? 'the stress test' : run.set ? 'new rooms' : run.check ? 'calm rooms' : run.tape ? 'the standard 100, recorded' : 'the standard 100'
  if (!run.kept) { run.kept = true; past.push({ name: run.check ? 'Plain program' : run.by || 'Your code', test, set: run.set, trouble: run.trouble, did, said: rooms.filter(r => r.said).length, oks: rooms.map(r => r.ok) }) }
  const me = past.at(-1), other = past.slice(0, -1).findLast(p => p.set === me.set && p.trouble === me.trouble), [lo, hi] = interval(did), say = []
  if (run.trouble !== 'stress') say.push(`${did} of 100 means that in all the rooms there could be, this program would most likely pass between ${lo}% and ${hi}%.`)
  if (other) {
    const { fixed, broken, chance } = compare(other.oks, me.oks), paired = run.trouble !== 'stress', odds = chance >= 0.0995 ? `about ${Math.round(chance * 100)} times in 100` : chance >= 0.001 ? `about ${Math.max(1, Math.round(chance * 1000))} times in 1,000` : 'less than once in 1,000 tries'
    say.push(fixed + broken ? `Against the run before (${other.name}, ${other.did}), room by room: ${fixed} fixed, ${broken} broken.${paired ? ` Two equally good programs would differ this much ${odds}${chance > 0.05 ? ', so this could be luck' : ''}.` : ''}` : `Same result in every room as the run before (${other.name}).`)
  }
  if (fedBack && run.set === fedBack.set && run.trouble === fedBack.trouble && me.name === 'Your code') say.push('Your AI has seen failures from these rooms. For a fair number, run it in 100 new ones.')
  $('sure').textContent = say.join(' '); $('sure').hidden = !say.length
  $('runs').hidden = past.length < 2
  $('run-list').replaceChildren(...past.slice(-6).map(p => {
    const [a, b] = interval(p.did), track = el('i', {}, el('u', {}), el('b', {})); track.firstChild.style.cssText = p.trouble === 'stress' ? 'display:none' : `left:${a}%;width:${b - a}%`; track.lastChild.style.left = `${p.did}%`
    return el('li', {}, el('span', {}, p.name, el('small', { textContent: p.test })), track, el('em', { textContent: `${p.did} did, ${p.said} said` }))
  }))
}

// ---------- the reel: one failure of each kind, slowed down around the moment it went wrong

function startReel() {
  const jolt = r => { const f = Math.round(r.cause.at), g = Math.min(r.n - 1, f + 40); let far = 0; for (const o of [105, 112, 119]) far = Math.max(far, Math.hypot(...[0, 1, 2].map(k => r.film[g * 126 + o + k] - r.film[f * 126 + o + k]))); return Math.min(far, 4000) }
  const list = tally(rooms).slice(0, 5).map(([c, n]) => ({ n, r: rooms.filter(r => r.cause?.cause === c).sort((a, b) => jolt(b) - jolt(a))[0] }))
  reel = { list, k: -1 }; document.body.classList.add('reel'); $('caption').hidden = false; nextScene(); $('hero').scrollIntoView()
}
function nextScene() {
  const s = reel.list[++reel.k]
  if (!s) { endReel(); choose(null); return }
  choose(s.r.room, Math.max(0, s.r.cause.at - 50))
  $('caption-count').textContent = s.n; $('caption-cause').textContent = `${CAUSES[s.r.cause.cause]}`; $('caption-text').textContent = `Room ${s.r.room + 1}. ${s.r.cause.text}.`
}
function endReel() { reel = null; document.body.classList.remove('reel'); $('caption').hidden = true }

// ---------- the map and one room

const MARK = { ok: '✓', lied: '✕', failed: '–' }, WORD = { ok: 'did it', lied: 'said done, but was not', failed: 'failed without claiming it' }
const tiles = Array.from({ length: 100 }, (_, i) => el('button', { type: 'button', tabIndex: i === 90 ? 0 : -1, onclick: () => { endReel(); choose(i) } }))
for (let row = 9; row >= 0; row--) $('map').append(...tiles.slice(row * 10, row * 10 + 10)) // the nearest robots are at the bottom, as in the picture
$('map').addEventListener('keydown', e => {
  const i = tiles.indexOf(e.target), to = { ArrowLeft: i % 10 ? i - 1 : i, ArrowRight: i % 10 < 9 ? i + 1 : i, ArrowUp: i < 90 ? i + 10 : i, ArrowDown: i > 9 ? i - 10 : i }[e.key]
  if (to === undefined || i < 0) return
  e.preventDefault(); tiles[i].tabIndex = -1; tiles[to].tabIndex = 0; tiles[to].focus()
})
function paintMap() {
  tiles.forEach((t, i) => {
    const s = over(i) ? rooms[i].state : '', key = s + (chosen === i)
    if (t.key === key) return
    t.key = key; t.className = `${s}${chosen === i ? ' on' : ''}`; t.textContent = s ? MARK[s] : ''
    t.setAttribute('aria-pressed', chosen === i)
    t.setAttribute('aria-label', `Room ${i + 1}${s ? ', ' + WORD[s] : ''}`)
  })
}
let held = 0 // when somebody last scrubbed: the replay waits a moment
let steps = [], mini = null, miniSeen = false
const watchMini = new IntersectionObserver(e => { miniSeen = e.at(-1).isIntersecting })
function choose(i, from = 0) {
  if (i !== null && !over(i)) return
  chosen = i; roomClock = Math.max(0, i !== null && calmEyes ? rooms[i].cause?.at ?? rooms[i].n : from); steps = []; mini = chart = null; miniSeen = false; watchMini.disconnect()
  stage?.look(i ?? 'all', !seen); // out of sight, the camera is there at once
  $('back').hidden = i === null || !stage; paintMap()
  const box = $('room')
  if (i === null) return box.replaceChildren(el('p', { className: 'soft', textContent: 'Pick a room to see what its robot did, step by step.' }))
  const r = rooms[i]
  const verdict = r.ok ? (r.said ? 'Said it was done, and it was' : 'Did it, but never said so') : r.said ? 'Said it was done. It wasn’t' : 'Failed, and didn’t claim otherwise'
  const list = el('ol', { tabIndex: 0 }); list.setAttribute('aria-label', 'Steps')
  steps = r.steps.map(s => {
    const note = s.event || s.log ? '' : stepNote(s)
    const li = el('li', { className: s.event ? 'event' : s.text === 'robot.done()' ? 'claim' : '' }, el('button', { type: 'button', onclick: () => { roomClock = s.at } }, s.text, ...(note ? [el('small', { textContent: note })] : [])))
    list.append(li); return { at: s.at, li }
  })
  const why = r.why[0].toUpperCase() + r.why.slice(1), row = run?.trouble === 'stress' ? ` ${STRESS[Math.floor(i / 20)].name}.` : ''
  chart = strip(r, f => { roomClock = f; held = performance.now() })
  if (stage) { mini = el('canvas', { width: 960, height: 540 }); mini.setAttribute('aria-hidden', 'true'); watchMini.observe(mini) }
  $('announce').textContent = `Room ${i + 1}. ${verdict}. ${why}.`
  const cause = r.cause && el('p', { className: 'cause' }, `${r.cause.text}. `, el('button', { type: 'button', className: 'link', textContent: 'Watch that moment', onclick: () => { roomClock = Math.max(0, r.cause.at - (calmEyes ? 0 : 45)); held = 0 } }))
  const bad = rooms.flatMap((q, k) => q && !q.ok ? [k] : []), jump = (text, k) => el('button', { type: 'button', className: 'small', textContent: text, onclick: () => { choose(k); $('room').querySelector('.jump button')?.focus({ preventScroll: true }) } })
  const jumps = bad.length > 1 && el('div', { className: 'row jump' }, jump('Next failure', bad.find(k => k > i) ?? bad[0]), jump('Previous failure', bad.findLast(k => k < i) ?? bad.at(-1)))
  box.replaceChildren(...(mini ? [mini] : []), chart.box, ...(jumps ? [jumps] : []), el('h3', { textContent: `Room ${i + 1}. ${verdict}.${row}` }), ...(cause ? [cause] : []), el('p', { className: 'soft', textContent: `${why}${r.error && r.cause?.cause !== 'crash' ? `. The program stopped: ${r.error}` : ''}.` }), list)
}

// ---------- the picture

let resized = true // sizes change just before a drawing, never after one, so the picture doesn't blink
function measure() {
  resized = false
  const h = $('hero').getBoundingClientRect(), a = document.querySelector('.say').getBoundingClientRect(), b = $('score').getBoundingClientRect()
  const free = innerWidth > 880 ? { x: a.right - h.left - 40, y: 10, w: h.right - a.right + 40, h: h.height - 20 } : { x: 0, y: a.bottom - h.top + 6, w: h.width, h: Math.max(160, b.top - a.bottom - 12) }
  stage.size(h.width, h.height, free)
}
let last = 0, slow = 0, quick = 0
function tick(now) {
  requestAnimationFrame(tick)
  const dt = Math.min(0.1, (now - last) / 1000); last = now
  if (run && run.back) {
    if (run.back === 100) { // the rest of the films end within five seconds
      const left = Math.max(0, ...rooms.map((r, i) => starts[i] + r.n - clock)), want = Math.max(50, left / Math.max(0.5, run.endBy ??= 5))
      run.endBy = Math.max(0.5, run.endBy - dt); rate += (want - rate) * Math.min(1, dt * 3)
    }
    if (!run.shown) { clock += dt * rate; score(); paintMap() } else if (clock < 1e7) clock += dt * 50
  }
  if (chosen !== null) {
    const r = rooms[chosen]
    const near = r.cause && reel ? Math.abs(roomClock - r.cause.at - 3) : 99
    if (!calmEyes && now - held > 1500) roomClock += dt * (near < 9 ? 8 : near < 16 ? 15 : 25)
    if (reel && stage) stage.turn += dt * 0.1
    if (reel && roomClock > Math.min(r.n + 20, r.cause.at + 48)) return nextScene()
    if (roomClock > r.n + 50) roomClock = 0
    chart?.show(roomClock)
    let at = -1; steps.forEach((s, i) => { if (s.at <= roomClock) at = i })
    if (at !== choose.at || steps !== choose.steps) { choose.at = at; choose.steps = steps; steps.forEach((s, i) => s.li.classList.toggle('now', i === at)); const li = steps[at]?.li, box = li?.parentNode; if (box && !box.matches(':hover,:focus-within')) box.scrollTop = li.offsetTop - box.offsetTop - 90 }
  }
  if (!stage || !(seen || miniSeen)) return
  if (slow > 30) { slow = 0; if (quick++ < 6) stage.lighten() }
  if (resized) measure()
  stage.draw(rooms, rooms.map((r, i) => i === chosen ? roomClock : clock - starts[i]), dt, chosen, calmEyes); if (mini && miniSeen) stage.mirror(mini)
  if (dt > 0.045 && !document.hidden) slow++; else slow = Math.max(0, slow - 2)
}
async function picture() {
  if (!stage || !run?.shown) return
  const w = 1600, h = 900, c = el('canvas', { width: w, height: h }), x = c.getContext('2d')
  const shot = picture.shot ??= stage.still(w, h, { x: 500, y: 10, w: 1090, h: 880 }, rooms)
  await Promise.all(['600 80px "Inter Display"', '400 30px Inter'].map(f => document.fonts.load(f).catch(() => {})))
  x.drawImage(shot, 0, 0)
  const by = $('who').value.trim(), said = rooms.filter(r => r.said).length, did = rooms.filter(r => r.ok).length
  const text = (t, px, y, color, font = '"Inter Display"', weight = 600) => { x.font = `${weight} ${px}px ${font}, sans-serif`; x.letterSpacing = weight === 600 ? `${-px * 0.03}px` : '0px'; x.fillStyle = color; x.fillText(t, 72, y) }
  text('100 robots,', 60, 128, '#f4f4f2'); text('one program', 60, 194, '#f4f4f2')
  text('Put the block on the cup.', 26, 812, '#a6a8b0', 'Inter', 400); text(`Things go wrong on the way.${/\.github\.io$/.test(location.hostname) ? ' ' + location.host + location.pathname.replace(/\/$/, '') : ''}`, 26, 846, '#a6a8b0', 'Inter', 400)
  if (by) { let t = by; x.font = '400 30px Inter, sans-serif'; while (x.measureText(t).width > 520 && t.length > 4) t = t.slice(0, -2).trimEnd() + '…'; text(t, 30, 250, '#a6a8b0', 'Inter', 400) }
  text(String(said), 180, 480, '#f4f4f2'); text('say it’s done', 34, 526, '#a6a8b0', 'Inter', 400)
  text(String(did), 180, 706, '#2dff8a'); text(run.trouble === 'stress' ? 'did it, in the stress test' : run.set ? 'did it, in 100 new rooms' : 'did it', 34, 752, '#a6a8b0', 'Inter', 400)
  picture.blob = await new Promise(r => c.toBlob(r, 'image/png'))
  if ($('shot').src) URL.revokeObjectURL($('shot').src)
  $('shot').src = URL.createObjectURL(picture.blob)
  $('shot').alt = `100 robots, one program${by ? ' by ' + by : ''}. ${said} say it’s done, ${did} did it.`
}
async function save() {
  const name = '100-robots.png'
  if (window.claude?.use) {
    const d = await window.claude.use('downloads').catch(() => null)
    try { if (d) { await d.save({ filename: name, data: picture.blob }); return } } catch { return toast('Not saved') }
    return toast('Press and hold the picture, or right-click it, to save it')
  }
  const a = el('a', { href: $('shot').src, download: name }); document.body.append(a); a.click(); a.remove()
}

// ---------- controls

function show(name) {
  tab = name
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.example === name)
  $('about').textContent = EXAMPLES[name].about; $('undo').hidden = true; problem()
  $('source').value = texts[name]; $('source').scrollTop = 0
}
function go() {
  const source = clean($('source').value)
  if (!source.trim()) { problem('There is no program yet. Copy the prompt into an AI and paste its answer here.'); return $('source').focus() }
  if (tab === 'own' && source !== $('source').value) { $('source').value = texts.own = source; store.set('own', source) }
  const pick = $('rooms').value
  picture.shot = null
  const set = pick === 'new' ? 1 + Math.floor(Math.random() * 1e6) : +pick || 0
  if (pick === 'new') { // keep them on the list, so the next version can be tried in the same rooms
    let o = $('rooms').querySelector('[data-kept]'); if (!o) { o = el('option'); o.dataset.kept = ''; $('rooms').children[1].before(o) }
    o.value = set; o.textContent = 'The same new 100'; $('rooms').value = String(set)
  }
  start({ source, by: EXAMPLES[tab].by, set, trouble: pick === 'stress' ? 'stress' : true })
  $('hero').scrollIntoView()
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.example) }
let earlier = ''
$('undo').onclick = () => { texts.own = earlier; store.set('own', earlier); show('own') }
$('source').oninput = () => {
  if (tab !== 'own') { tab = 'own'; earlier = texts.own; $('undo').hidden = !earlier.trim(); for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.example === 'own'); $('about').textContent = EXAMPLES.own.about }
  texts.own = $('source').value; store.set('own', texts.own)
}
$('run').onclick = go
$('live').onclick = () => { show('first-try'); $('rooms').value = '0'; go() }
$('copy-prompt').onclick = () => copy(PROMPT, 'Prompt copied. Paste it into any AI')
$('go-paste').onclick = () => { show('own'); $('work').scrollIntoView(); $('source').focus({ preventScroll: true }); $('source').select() }
$('copy-failures').onclick = () => { fedBack = run; copy(failureNote(rooms, run.trouble), 'Failures copied. Paste them into the same chat') }
$('replay').onclick = () => { endReel(); choose(null); tidy(); starts.fill(0); clock = 0; rate = 50; run.shown = false; run.endBy = 9; $('skip').hidden = false; $('hero').scrollIntoView() }
$('why').onclick = () => {
  if (stage && !calmEyes) return startReel()
  $('results').scrollIntoView(); const [c] = tally(rooms)[0]; choose(rooms.findIndex(r => r.cause?.cause === c))
}
$('skip').onclick = () => { if (run?.back === 100) toEnd(); else if (run?.tape) run.skip = true; else clock += 4000 }
$('stop').onclick = () => broken({ message: 'You stopped this run.' })
$('back').onclick = () => { endReel(); choose(null) }
$('check').onclick = () => { const source = texts['known-good']; picture.shot = null; start({ source, trouble: false, check: true }); $('hero').scrollIntoView() }
$('picture').onclick = async () => { $('who').value = run.by || store.get('who') || ''; await picture(); $('shot-note').textContent = 'You can also press and hold the picture, or right-click it, to save it.'; $('sheet').showModal() }
$('who').oninput = () => { if (!run.by) store.set('who', $('who').value); clearTimeout(picture.t); picture.t = setTimeout(picture, 200) }
$('save').onclick = save
$('copy-shot').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture.blob })]); toast('Picture copied') } catch { toast('Copying pictures is blocked here. Press and hold it, or right-click it') } }
$('close').onclick = () => $('sheet').close()

// ---------- start

const example = name => fetch(file(`examples/${name}.js`)).then(r => { if (!r.ok) throw new Error(`examples/${name}.js did not load`); return r.text() })
// All downloads start at once. The picture comes first, then the physics, which is ten times larger.
const art = Promise.all([import('./stage.js'), packed(phone ? 'look-light.json' : 'look-fine.json'), packed('idle.json')])
const opens = !texts.own.trim() && !calmEyes && !navigator.connection?.saveData // whether a run plays by itself
const opening = opens ? tape(1) : null; opening?.catch(() => {}) // an old browser can't unpack it, and waits for the physics
const supplies = Promise.allSettled([art, opening]).then(supply); supplies.catch(() => {})
await Promise.all(['first-try', 'second-try', 'careful', 'known-good'].map(async n => { texts[n] = await example(n) }))
show(texts.own.trim() ? 'own' : 'first-try')
paintMap()
try {
  const [{ Stage }, look, idle] = await art
  stage = new Stage($('scene'), look, new Int16Array(idle), phone)
  stage.onpick = i => { if (over(i)) { endReel(); choose(i); toast(`Room ${i + 1}. Its steps are further down, under The rooms`) } }
  measure(); stage.look('near', true); performance.mark('picture')
  const watch = new ResizeObserver(() => { resized = true }); watch.observe($('hero')); watch.observe($('score'))
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting }).observe($('hero'))
} catch (e) { console.warn('No 3D here:', e); $('scene').hidden = true; $('no3d').hidden = false }
import('./study.js').then(m => m.show($('study'))).catch(() => {}) // the page works without it
requestAnimationFrame(tick)
if (opening) playTape(opening).catch(() => {})
$('run').disabled = $('check').disabled = false
try {
  await hire(supplies)
  if (run?.tape) score()
  if (!run) status('Ready')
  if (!run && opens) start({ source: clean(texts['first-try']), by: EXAMPLES['first-try'].by })
} catch (e) {
  noPhysics = true; if (run?.tape) score(); else { run = null; $('stop').hidden = $('skip').hidden = true; status('The physics could not start in this browser') }
  $('run').disabled = $('check').disabled = $('live').disabled = true
  problem(`The robots can’t run here: ${e.message}. A current Chrome, Edge, Firefox or Safari should work.`)
}
