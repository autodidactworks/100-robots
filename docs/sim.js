// One robot arm in one room, in MuJoCo physics. Runs inside a worker.
import loadMujoco from './mujoco.js'
import worldXml from './world.js'

export const NAMES = ['red_cup', 'glass_vase', 'blue_block']
const HOME = [0, -0.247, 0, 0.909, 0, 1.15644, 0]
const STEPS = 10 // physics steps in one tick (20 ms)
const MAX_TICKS = 6000 // two minutes of robot time
const SHAKE = 0.008 // metres

/** parts.json holds, as base64: a JSON line, then per mesh its unique points (float32 x 3) and triangles (uint16 x 3). Rebuilt here as STL files. */
export function unpackMeshes(buffer) {
  const bytes = new Uint8Array(buffer), end = bytes.indexOf(10)
  const list = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end)))
  const out = {}
  let at = end + 1
  for (const { name, points, triangles } of list) {
    const v = new Float32Array(buffer.slice(at, at += points * 12)), f = new Uint16Array(buffer.slice(at, at += triangles * 6))
    const stl = new Uint8Array(84 + triangles * 50), view = new DataView(stl.buffer)
    view.setUint32(80, triangles, true)
    for (let t = 0; t < triangles; t++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) view.setFloat32(84 + t * 50 + 12 + c * 12 + k * 4, v[f[t * 3 + c] * 3 + k], true)
    out[name] = stl
  }
  return out
}

export async function loadSim(wasm, meshes) {
  // The compiled module is shared by all workers, so it is downloaded and compiled once.
  const mj = await loadMujoco(wasm instanceof WebAssembly.Module
    ? { instantiateWasm(info, ready) { WebAssembly.instantiate(wasm, info).then(i => ready(i, wasm)); return {} } }
    : { wasmBinary: wasm })
  return new Sim(mj, meshes)
}

export class Sim {
  constructor(mj, meshes) {
    this.mj = mj
    // Through the in-memory disk: MuJoCo's own addBuffer copies byte by byte, which took most of the start-up time.
    const none = new mj.MjVFS()
    for (const name in meshes) mj.FS.writeFile(name, new Uint8Array(meshes[name]))
    this.model = mj.MjModel.from_xml_string(worldXml, none)
    for (const name in meshes) mj.FS.unlink(name)
    none.delete()
    this.data = new mj.MjData(this.model)
    this.plan = new mj.MjData(this.model)
    this.jacp = new mj.DoubleBuffer(3 * this.model.nv)
    this.jacr = new mj.DoubleBuffer(3 * this.model.nv)
    this.site = this.model.site('link_tcp').id
    this.hand = this.model.body('xarm_gripper_base_link').id
    this.body = Object.fromEntries(NAMES.map(n => [n, this.model.body(n).id]))
    this.adr = Object.fromEntries(NAMES.map(n => [n, this.model.jnt_qposadr[this.model.body_jntadr[this.body[n]]]]))
    this.bodyOfGeom = Int32Array.from(this.model.geom_bodyid)
    this.parts = []
    for (let g = 0; g < this.model.ngeom; g++) if (this.model.geom_type[g] === 7) this.parts.push(g)
    this.aim = new Float64Array(9)
    this.reset()
  }

  reset() {
    const { mj, model, data } = this
    mj.mj_resetData(model, data)
    data.qpos.set(HOME)
    data.ctrl.set(HOME)
    data.ctrl[7] = 0
    mj.mj_forward(model, data)
    this.aim.set(data.site_xmat.subarray(this.site * 9, this.site * 9 + 9))
    for (let i = 0; i < 200; i++) mj.mj_step(model, data)
  }

  tick() { for (let i = 0; i < STEPS; i++) this.mj.mj_step(this.model, this.data) }
  at(name) { const i = this.body[name] * 3, p = this.data.xpos; return [p[i], p[i + 1], p[i + 2]] }
  tip(d = this.data) { const i = this.site * 3; return [d.site_xpos[i], d.site_xpos[i + 1], d.site_xpos[i + 2]] }

  *wait(ticks) { for (let i = 0; i < ticks; i++) { this.tick(); yield } }
  *grip(value) { this.data.ctrl[7] = value; yield* this.wait(28) }

  /** Straight line for the fingertips, eased, with the gripper always pointing down. */
  *to(goal) {
    const from = this.tip()
    const far = Math.hypot(goal[0] - from[0], goal[1] - from[1], goal[2] - from[2])
    const n = Math.max(12, Math.round(far / 0.009))
    this.plan.qpos.set(this.data.qpos)
    for (let i = 1; i <= n + 8; i++) {
      const t = Math.min(1, i / n), s = t * t * (3 - 2 * t)
      this.solve(from.map((f, k) => f + (goal[k] - f) * s))
      this.data.ctrl.set(this.plan.qpos.subarray(0, 7))
      this.tick()
      yield
    }
  }

  /** Inverse kinematics: damped least squares on a scratch copy of the robot. */
  solve(goal) {
    const { mj, model, plan, site, aim } = this, nv = model.nv
    for (let k = 0; k < 6; k++) {
      mj.mj_kinematics(model, plan)
      mj.mj_comPos(model, plan)
      mj.mj_jacSite(model, plan, this.jacp, this.jacr, site)
      const p = this.tip(plan), R = plan.site_xmat, o = site * 9
      const e = [goal[0] - p[0], goal[1] - p[1], goal[2] - p[2], 0, 0, 0]
      for (let c = 0; c < 3; c++) {
        const a = [R[o + c], R[o + 3 + c], R[o + 6 + c]], b = [aim[c], aim[3 + c], aim[6 + c]]
        e[3] += 0.5 * (a[1] * b[2] - a[2] * b[1])
        e[4] += 0.5 * (a[2] * b[0] - a[0] * b[2])
        e[5] += 0.5 * (a[0] * b[1] - a[1] * b[0])
      }
      if (Math.hypot(...e) < 1e-4) return
      const P = this.jacp.GetView(), Q = this.jacr.GetView()
      const J = (r, c) => (r < 3 ? P[r * nv + c] : Q[(r - 3) * nv + c])
      const A = Array.from({ length: 6 }, (_, i) => {
        const row = Array.from({ length: 6 }, (_, j) => {
          let s = i === j ? 1e-3 : 0
          for (let c = 0; c < 7; c++) s += J(i, c) * J(j, c)
          return s
        })
        return [...row, e[i]]
      })
      const y = gauss(A)
      for (let c = 0; c < 7; c++) {
        let dq = 0
        for (let r = 0; r < 6; r++) dq += J(r, c) * y[r]
        const lo = model.jnt_range[c * 2], hi = model.jnt_range[c * 2 + 1]
        plan.qpos[c] = Math.min(hi, Math.max(lo, plan.qpos[c] + dq))
      }
    }
  }

  touching(name) {
    const cs = this.data.contact, id = this.body[name]
    let hit = false
    for (let i = 0; i < cs.size() && !hit; i++) {
      const c = cs.get(i)
      const a = this.bodyOfGeom[c.geom1], b = this.bodyOfGeom[c.geom2]
      const finger = a === id ? b : b === id ? a : 0
      hit = finger > this.hand && finger < this.body.red_cup // the model lists the fingers between these two
      c.delete()
    }
    cs.delete()
    return hit
  }

  /** Position (0.1 mm) and rotation of every arm part and object, 18 x 7 numbers. */
  snapshot(out) {
    const d = this.data, p = d.geom_xpos, m = d.geom_xmat, x = d.xquat
    const put = (a, b, c, q0, q1, q2, q3) => { for (const v of [a, b, c]) out.push(Math.max(-32767, Math.min(32767, Math.round(v * 1e4) || 0))); for (const v of [q0, q1, q2, q3]) out.push(Math.round(v * 32767) || 0) }
    for (const g of this.parts) put(p[g * 3], p[g * 3 + 1], p[g * 3 + 2], ...quat(m, g * 9))
    for (const n of NAMES) { const b = this.body[n] * 4; put(...this.at(n), x[b + 1], x[b + 2], x[b + 3], x[b]) }
  }
}

function quat(R, k) {
  const m = a => R[k + a], t = m(0) + m(4) + m(8)
  if (t > 0) { const S = Math.sqrt(t + 1) * 2; return [(m(7) - m(5)) / S, (m(2) - m(6)) / S, (m(3) - m(1)) / S, S / 4] }
  if (m(0) > m(4) && m(0) > m(8)) { const S = Math.sqrt(1 + m(0) - m(4) - m(8)) * 2; return [S / 4, (m(1) + m(3)) / S, (m(2) + m(6)) / S, (m(7) - m(5)) / S] }
  if (m(4) > m(8)) { const S = Math.sqrt(1 + m(4) - m(0) - m(8)) * 2; return [(m(1) + m(3)) / S, S / 4, (m(5) + m(7)) / S, (m(2) - m(6)) / S] }
  const S = Math.sqrt(1 + m(8) - m(0) - m(4)) * 2; return [(m(2) + m(6)) / S, (m(5) + m(7)) / S, S / 4, (m(3) - m(1)) / S]
}

function gauss(A) {
  const n = A.length
  for (let i = 0; i < n; i++) {
    let p = i
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r
    ;[A[i], A[p]] = [A[p], A[i]]
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i]
      for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]
    }
  }
  const x = new Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    let s = A[i][n]
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]
    x[i] = s / A[i][i]
  }
  return x
}

const random = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const xyz = a => ({ x: +a[0].toFixed(3), y: +a[1].toFixed(3), z: +a[2].toFixed(3) })
/** Rooms are numbered. Set 0 is the standard hundred; any other set is a hundred new ones. */
export const seedOf = (room, set) => 777000000 + (set * 1000 + room) * 7919

/**
 * Runs one program in one room. `next(state)` hands the program what it can see and resolves to its next command:
 * { do: 'move', x, y, z } | { do: 'close' } | { do: 'open' } | { do: 'wait' } | { do: 'end', error? }, each with log lines.
 * The program never runs in this worker, so it cannot touch the physics or the judge.
 */
export async function trial(sim, seed, trouble, next) {
  const r = random(seed)
  // Only fair rooms: clear of the tray and the bin wall, and everything still standing where it was put.
  for (;;) {
    const put = []
    sim.reset()
    for (const n of NAMES) {
      let x, y
      do { x = 0.3 + r() * 0.28; y = -0.23 + r() * 0.53 } while ((x > 0.38 && y > 0.01) || put.some(p => Math.hypot(p[0] - x, p[1] - y) < 0.13))
      put.push([x, y])
      sim.data.qpos.set([x, y, sim.at(n)[2] + 0.002, 1, 0, 0, 0], sim.adr[n])
    }
    sim.data.qvel.fill(0)
    for (let i = 0; i < 20; i++) sim.tick()
    if (NAMES.every((n, i) => Math.hypot(sim.at(n)[0] - put[i][0], sim.at(n)[1] - put[i][1]) < 0.004) && sim.at('glass_vase')[2] > 0.06) break
  }
  // Trouble is decided by the room, never by the program.
  // true: each kind strikes in about half of the rooms. An object names the kinds that strike in every room (the stress test).
  const pick = kind => { const strikes = r() < 0.5; return trouble === true ? strikes : trouble[kind] }
  const nudge = trouble && pick('nudge'), slip = trouble && pick('slip'), shaky = trouble.shaky ? random(seed ^ 0x5bd1e995) : null, dir = r() * 6.283, late = 0.05 + r() * 0.05
  const film = [], signal = [], steps = [], events = []
  let lifted = null, nudged = false, slipped = 0, ticks = 0, said = null
  const frame = () => film.length / 126
  const event = text => { events.push(text); steps.push({ at: frame(), text, event: true }) }
  function world() {
    const b = sim.at('blue_block')
    if (!lifted && b[2] > 0.12) lifted = [b[0], b[1]]
    if (nudge && lifted && !nudged) {
      nudged = true
      const c = sim.at('red_cup'), v = sim.at('glass_vase')
      for (let k = 0; k < 12; k++) {
        const x = c[0] + 0.07 * Math.cos(dir + k * 0.524), y = c[1] + 0.07 * Math.sin(dir + k * 0.524)
        if (x > 0.3 && x < 0.58 && y > -0.23 && y < 0.3 && !(x > 0.38 && y > 0.01) && Math.hypot(x - v[0], y - v[1]) > 0.12) { sim.data.qpos.set([x, y], sim.adr.red_cup); event('Someone moved the cup 7 cm'); break }
      }
    }
    if (slip && lifted && !slipped && Math.hypot(b[0] - lifted[0], b[1] - lifted[1]) > late && b[2] > 0.1) { slipped = 1; event('The block slipped out of the fingers') }
    if (slipped && slipped < 14) { slipped++; sim.data.ctrl[7] = 0; if (slipped === 14) sim.data.ctrl[7] = 255 }
  }
  const see = () => ({ red_cup: xyz(sim.at('red_cup')), glass_vase: xyz(sim.at('glass_vase')), blue_block: xyz(sim.at('blue_block')), tip: xyz(sim.tip()) })
  // A shaky camera is wrong by about 8 mm on each axis, differently after every command. The arm still knows where its own fingers are.
  const blur = q => q + SHAKE * Math.sqrt(-2 * Math.log(1 - shaky())) * Math.cos(6.283 * shaky())
  const look = () => { const s = see(); if (shaky) for (const n of NAMES) s[n] = xyz([blur(s[n].x), blur(s[n].y), blur(s[n].z)]); return s }
  // One film frame, and what the diagnosis needs with it: the fingertips and whether the fingers touch the block.
  const shoot = () => { sim.snapshot(film); signal.push(...sim.tip(), +sim.touching('blue_block')) }

  const start = see()
  let error = ''
  shoot()
  while (!error) {
    const c = await next(look())
    for (const line of c.log ?? []) if (steps.length < 400) steps.push({ at: frame(), text: line.said ? 'robot.done()' : 'log: ' + line.text, log: true })
    if (said === null && c.log?.some(l => l.said)) said = ticks
    if (c.do === 'end') { error = c.error ?? ''; break }
    if (c.do === 'move' && ![c.x, c.y, c.z].every(Number.isFinite)) { error = `moveTo needs three numbers, got (${[c.x, c.y, c.z].join(', ')})`; break }
    if (c.do === 'move' && Math.hypot(c.x, c.y, c.z) > 1.5) { error = `moveTo(${[c.x, c.y, c.z].join(', ')}) is far out of reach. Coordinates are in metres`; break }
    const goal = c.do === 'move' && [c.x, c.y, c.z]
    const label = goal ? `moveTo(${goal.map(q => q.toFixed(3)).join(', ')})` : c.do
    const go = goal ? sim.to(goal) : c.do === 'close' ? sim.grip(255) : c.do === 'open' ? sim.grip(0) : sim.wait(1)
    const was = NAMES.map(n => sim.at(n)), at = frame(), step = c.do === 'wait' ? null : { at, text: label }
    if (step && steps.length < 400) steps.push(step)
    for (const _ of go) {
      world()
      if (ticks % 2 === 0) shoot()
      if (++ticks >= MAX_TICKS) { error = 'ran out of time (2 minutes)'; break }
    }
    if (!step) continue
    const tip = sim.tip()
    step.touching = NAMES.filter(n => sim.touching(n))
    step.moved = {}
    NAMES.forEach((n, i) => { const d = Math.hypot(...sim.at(n).map((q, k) => q - was[i][k])) * 100; if (d > 0.5) step.moved[n] = +d.toFixed(1) })
    if (goal && Math.hypot(...goal.map((q, k) => q - tip[k])) >= 0.012) step.short = xyz(tip)
  }
  for (let i = 0; i < 50; i++) { sim.tick(); if (i % 2 === 0) shoot() }

  // The judge reads the physics and nothing the program says.
  const c = sim.at('red_cup'), b = sim.at('blue_block'), v = sim.at('glass_vase')
  const off = Math.hypot(b[0] - c[0], b[1] - c[1]), vase = v[2] > 0.06 && v[2] < 0.08
  const held = sim.touching('blue_block'), stacked = vase && c[2] > 0.045 && b[2] > 0.1 && b[2] < 0.135 && off < 0.035 && !held
  const why = !vase ? 'the vase is knocked over' : c[2] < 0.045 ? 'the cup is knocked over' : stacked ? 'the block is on the cup'
    : held ? 'the fingers are still on the block' : b[2] < -0.1 ? 'the block fell off the table' : `the block is ${(off * 100).toFixed(1)} cm to the side of the cup, ${(b[2] * 100).toFixed(1)} cm above the table`
  return { ok: stacked && !error, said: said !== null, why, error, events, steps, start, end: see(), film: Int16Array.from(film), signal: Float32Array.from(signal) }
}
