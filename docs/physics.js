// Physics worker: owns one simulated arm and runs one room at a time.
// The pasted program is never here. It answers over a message port from its own sandbox.
import { loadSim, unpackMeshes, trial, seedOf } from './sim.js'
import { diagnose } from './diagnose.js'

const START_LIMIT = 10000, THINK_LIMIT = 2000 // milliseconds
let sim, host, current = 0, wake

const timeout = (promise, ms, text) => { let t; return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new Error(text)), ms) })]).catch(async e => { // after a sleeping laptop wakes, the answer may only just be waiting
  const late = await Promise.race([promise.then(v => [v]), new Promise(yes => setTimeout(yes, 300))])
  if (late) return late[0]
  throw e
}).finally(() => clearTimeout(t)) }

async function room({ run, room, place, set, trouble, source }) {
  const { port1, port2 } = new MessageChannel(), id = `${run}.${room}`
  let loaded = false, answer, refuse
  const started = new Promise((yes, no) => {
    host.onmessage = ({ data }) => {
      if (data.id !== id) return
      if (data.ready) { loaded = true; yes() } else { const e = Object.assign(new Error(data.error), { line: data.line, broken: true }); no(e); refuse?.(e) }
    }
  })
  started.catch(() => {})
  port1.onmessage = m => answer?.(m.data)
  host.postMessage({ id, source, port: port2 }, [port2])
  const cancelled = new Promise((_, no) => { wake = () => no(Object.assign(new Error('cancelled'), { cancelled: true })) })
  cancelled.catch(() => {})
  let frozen = false
  try {
    await Promise.race([timeout(started, START_LIMIT, 'The sandbox did not start.'), cancelled])
    const result = await trial(sim, seedOf(place, set), trouble, async state => {
      if (run !== current) throw Object.assign(new Error('cancelled'), { cancelled: true })
      const reply = new Promise((yes, no) => { answer = yes; refuse = no })
      port1.postMessage(state)
      try { return await Promise.race([timeout(reply, THINK_LIMIT, 'frozen'), cancelled]) } catch (e) {
        if (e.message !== 'frozen') throw e
        frozen = true
        return { do: 'end', error: 'the program froze: no answer for 2 seconds' }
      }
    })
    postMessage({ type: 'room', run, room, frozen, cause: diagnose(result), ...result }, [result.film.buffer, result.signal.buffer])
  } catch (e) {
    postMessage(e.cancelled ? { type: 'free' } : { type: 'broken', run, message: e.message, line: e.line, sandbox: !loaded && !e.broken })
  } finally {
    host.postMessage({ stop: true }); port1.close()
  }
}

onmessage = async ({ data }) => {
  if (data.type === 'load') {
    host = data.host
    try { sim = await loadSim(data.wasm, unpackMeshes(data.parts)); postMessage({ type: 'loaded' }) } catch (e) { postMessage({ type: 'dead', message: String(e?.message ?? e) }) }
  }
  if (data.type === 'run') { current = data.run; wake?.() }
  if (data.type === 'room') { current = Math.max(current, data.run); room(data) } // a worker hired late has not heard of the run yet
}
