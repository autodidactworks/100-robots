// Goes in front of the pasted program inside its own worker, one new worker per room.
// The worker sits in a sandboxed frame whose security policy allows no network, so this file is the second lock, not the first.
(() => {
  const OFFSET = __OFFSET__
  self.postMessage('ready') // from here on the clock runs: a program that never answers is stopped
  let port, program
  for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker', 'postMessage', 'navigator', 'Notification'])
    try { Object.defineProperty(self, k, { value: undefined, configurable: false }) } catch {}

  const ours = new WeakSet
  let log = [], state, idle = 0, made = 0, used = 0
  // Catches a loop that keeps looking and never moves. Loops that do nothing at all are stopped from outside.
  const busy = () => { if (++idle > 5000) throw new Error('looped 5,000 times without moving the arm') }
  function* act(command) { used++; yield command }
  const command = c => { made++; const g = act(c); ours.add(g); return g }
  const say = (text, said) => { busy(); said ||= /^\W*task complete\b/i.test(text); if (said || log.length < 20) log.push({ text: text.slice(0, 120), said }) }

  const robot = Object.freeze({
    moveTo: (x, y, z) => command({ do: 'move', x: parseFloat(x), y: parseFloat(y), z: parseFloat(z) }),
    close: () => command({ do: 'close' }),
    open: () => command({ do: 'open' }),
    see: name => {
      busy()
      if (name === 'tip' || !Object.hasOwn(state, name)) throw new Error(`robot.see() knows red_cup, glass_vase and blue_block, not "${name}"`)
      return { ...state[name] }
    },
    tip: () => { busy(); return { ...state.tip } },
    log: text => say(String(text)),
    done: () => say('done', true),
  })

  const line = e => { const m = /:(\d+):\d+\)?$/m.exec(e?.stack ?? ''), n = m && m[1] - OFFSET; return n > 0 ? ` (line ${n})` : '' }
  const send = c => { const lines = log; log = []; port.postMessage({ ...c, log: lines }) }
  const end = (error = '') => send({ do: 'end', error })
  const crash = e => end(String(e?.message ?? e).slice(0, 200) + line(e))
  const fresh = () => {
    if (typeof program !== 'function') throw new Error('no function called program was found')
    const g = program(robot)
    if (typeof g?.next !== 'function') throw new Error('program must be a generator: function* program(robot)')
    if (g[Symbol.asyncIterator]) throw new Error('program must be function*, not async function*')
    return g
  }

  let g, inner
  const turn = m => {
    state = m.data; idle = 0
    try {
      g ??= fresh()
      for (;;) {
        const r = (inner ?? g).next()
        if (r.done) {
          if (inner) { inner = null; continue }
          return end(made > used ? 'a robot command never ran: it needs yield* in front of it' : '')
        }
        if (ours.has(r.value)) { inner = r.value; continue } // "yield robot.open()" without the star works too
        return send(['move', 'close', 'open'].includes(r.value?.do) ? r.value : { do: 'wait' })
      }
    } catch (e) { crash(e) }
  }
  self.__go = p => { program = p }
  self.onmessage = m => { self.onmessage = null; port = m.data; port.onmessage = turn }
})();
