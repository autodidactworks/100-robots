// The 3D picture: 100 arms on 100 tables, drawn with 20 instanced meshes.
import * as THREE from './three.module.js'

const N = 100, PARTS = 18, GAP = 1.12, FOV = 32
export const FRAME = PARTS * 7 // numbers in one film frame
const DARK = new THREE.Color('#17181b'), GREY = new THREE.Color('#34363d')
const LIGHT = { ok: ['#0b5a30', '#2dff8a'], lied: ['#6a120c', '#ff3b26'], failed: ['#3a3b40', '#9a9ca5'] }
for (const k in LIGHT) LIGHT[k] = LIGHT[k].map(c => new THREE.Color(c))

const cell = i => [((9 - Math.floor(i / 10)) - 4.5) * GAP - 0.25, ((i % 10) - 4.5) * GAP]
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
const turned = p => new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), 24).rotateX(Math.PI / 2)
const paint = (color, roughness = 0.45, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more })

// Light trails: where the fingertips have been, as ribbons that always face the camera.
// Paths sit in one texture (a row per room), so a frame only sends 100 small numbers to the graphics card.
const TRAIL_VERTEX = `
attribute vec2 seg; uniform sampler2D path, info; uniform vec2 px; uniform float width;
varying float side, glow; varying vec3 tint;
void main() {
  int room = int(seg.x), k = int(seg.y);
  vec4 now = texelFetch(info, ivec2(room, 0), 0); // head, brightness, done
  if (seg.y >= now.x || now.y <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 A = texelFetch(path, ivec2(k, room), 0).xyz, B = mix(A, texelFetch(path, ivec2(k + 1, room), 0).xyz, min(1., now.x - seg.y));
  vec4 a = projectionMatrix * viewMatrix * vec4(A, 1.), b = projectionMatrix * viewMatrix * vec4(B, 1.);
  vec2 d = (b.xy / b.w - a.xy / a.w) * px; d = length(d) > 1e-3 ? normalize(d) : vec2(1., 0.);
  vec4 p = mix(a, b, position.x);
  p.xy += (vec2(-d.y, d.x) * position.y + d * (position.x - .5) * .3) * width / px * p.w;
  gl_Position = p; side = position.y; tint = texelFetch(info, ivec2(room, 1), 0).rgb;
  glow = now.y * mix(.1 + .9 * exp((seg.y - now.x) * .07), .42, now.z);
}`
const TRAIL_PIXEL = `varying float side, glow; varying vec3 tint; void main() { gl_FragColor = vec4(tint * glow * exp(-side * side * 3.5), 1.); }`

function unpackLook(buffer) {
  const bytes = new Uint8Array(buffer), end = bytes.indexOf(10)
  let at = end + 1
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0, end))).map(({ tone, corners }) => {
    const p = new Int16Array(buffer.slice(at, at += corners * 6)), n = new Int8Array(buffer.slice(at, at += corners * 3))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, v => v / 5e4), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true))
    return { tone, g }
  })
}

export class Stage {
  constructor(canvas, look, idle, small) {
    this.canvas = canvas
    this.idle = idle // the first frame of every standard room, so the picture is there before the physics is
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.25
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2)
    const scene = this.scene = new THREE.Scene()
    scene.background = new THREE.Color('#050506')
    scene.fog = new THREE.Fog('#050506', 16, 40)
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80); this.cam.up.set(0, 0, 1)
    const key = this.key = new THREE.DirectionalLight('#fff0dc', 2.8)
    key.position.set(5, -7, 11); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 2048 : 4096); key.shadow.normalBias = 0.02
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 30 })
    const rim = new THREE.DirectionalLight('#aab8ff', 0.8); rim.position.set(-8, 7, 4)
    scene.add(key, rim, new THREE.HemisphereLight('#8e95ac', '#101012', 0.6))

    const many = (g, m, shadow = true) => { const o = new THREE.InstancedMesh(g, m, N); o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; scene.add(o); return o }
    const tones = [paint('#ecebe7', 0.35, 0.05), paint('#8f9095', 0.35, 0.6), paint('#1f2026', 0.45, 0.3)]
    this.movers = unpackLook(look).map(p => many(p.g, tones[p.tone]))
    this.movers.push(
      many(turned([[0, -0.05], [0.022, -0.05], [0.031, 0], [0.031, 0.05], [0.0275, 0.048], [0.0275, 0], [0.023, -0.04], [0, -0.042]]), paint('#ff3b26', 0.3, 0, { side: 2 })),
      many(turned([[0, -0.07], [0.021, -0.07], [0.026, -0.03], [0.024, 0.01], [0.014, 0.045], [0.019, 0.07]]), paint('#bfe6ff', 0.1, 0, { transparent: true, opacity: 0.6, side: 2 })),
      many(new THREE.BoxGeometry(0.044, 0.044, 0.044), paint('#3f74ff', 0.35)))
    this.top = many(new THREE.BoxGeometry(0.98, 1.04, 0.03), paint('#ffffff', 0.85), false)
    this.edge = many(new THREE.BoxGeometry(1.03, 1.09, 0.02), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), false)
    // The tray and the bin are in the physics, so they are in the picture.
    const still = paint('#26272c', 0.7), fixed = [[0.53, 0.16, 0.005, 0.18, 0.18, 0.01], [0.5, -0.41, 0.004, 0.15, 0.15, 0.008], [0.575, -0.41, 0.045, 0.008, 0.158, 0.09], [0.425, -0.41, 0.045, 0.008, 0.158, 0.09], [0.5, -0.335, 0.045, 0.158, 0.008, 0.09], [0.5, -0.485, 0.045, 0.158, 0.008, 0.09]]
      .map(([x, y, z, a, b, c]) => ({ o: many(new THREE.BoxGeometry(a, b, c), still), x, y, z }))
    const M = this.M = new THREE.Matrix4()
    for (let i = 0; i < N; i++) {
      const [x, y] = cell(i)
      this.top.setMatrixAt(i, M.makeTranslation(x + 0.3, y, -0.017)); this.edge.setMatrixAt(i, M.makeTranslation(x + 0.3, y, -0.026))
      for (const f of fixed) f.o.setMatrixAt(i, M.makeTranslation(x + f.x, y + f.y, f.z))
    }
    const K = this.K = small ? 128 : 256, seg = new Float32Array(N * (K - 1) * 2)
    for (let i = 0, a = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { seg[a++] = i; seg[a++] = k }
    const strip = new THREE.InstancedBufferGeometry(), table = (w, h) => { const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
    strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3)); strip.setIndex([0, 1, 2, 2, 1, 3])
    strip.setAttribute('seg', new THREE.InstancedBufferAttribute(seg, 2)); strip.instanceCount = N * (K - 1)
    this.path = table(K, N); this.info = table(N, 2); this.drawn = Array(N)
    this.trail = new THREE.Mesh(strip, new THREE.ShaderMaterial({ vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL_PIXEL, uniforms: { path: { value: this.path }, info: { value: this.info }, px: { value: new THREE.Vector2() }, width: { value: 2 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }))
    this.trail.frustumCulled = false; scene.add(this.trail)
    this.order = i => i // which of the 100 idle poses a room starts from
    this.P = new THREE.Vector3(); this.R = new THREE.Quaternion(); this.R2 = new THREE.Quaternion(); this.S = new THREE.Vector3(1, 1, 1); this.C = new THREE.Color()
    this.pose = { az: 0, el: 0.15, dist: 4, x: 0, y: 0, z: 0 }; this.goal = null; this.turn = 0; this.tilt = 0
    this.drag(); this.look('near', true)
  }

  /** Where the camera should be: 'near' (standing among the first robots), 'all', or a room number. */
  look(what, now = false) { this.what = what; this.turn = this.tilt = 0; if (now) { this.pose = this.aim(); } this.moved = performance.now() }
  aim() {
    const { what } = this
    if (what === 'near') return { az: -0.5, el: 0.2, dist: this.wide ? 4.6 : 5.6, x: 3.9, y: -0.6, z: 0.28 }
    if (what === 'all') { const az = -0.24, el = this.wide ? 0.6 : 1.02; return { az, el, dist: this.fit(az, el), x: 0, y: 0, z: 0 } }
    const [x, y] = cell(what)
    return { az: -0.5, el: 0.66, dist: this.wide ? 2.9 : 4.3, x: x + (this.wide ? 0.36 : 0.44), y, z: this.wide ? 0.1 : 0.04 }
  }
  place(cam, p) {
    const el = clamp(p.el + this.tilt, 0.08, 1.45), az = p.az + this.turn + (this.whole || cam === this.probe ? 0 : 0.05 * Math.sin((this.sway ?? 0) * 0.16))
    cam.position.set(p.x + p.dist * Math.cos(el) * Math.cos(az), p.y + p.dist * Math.cos(el) * Math.sin(az), p.z + p.dist * Math.sin(el))
    cam.lookAt(p.x, p.y, p.z); cam.updateMatrixWorld()
  }
  /** The distance at which all 100 tables are just inside the free part of the picture. */
  fit(az, el) {
    const cam = this.probe ??= new THREE.PerspectiveCamera(FOV, 1, 0.1, 80); cam.up.set(0, 0, 1)
    cam.aspect = this.free.w / this.free.h; cam.fov = FOV * this.free.h / this.h; cam.updateProjectionMatrix()
    const t = this.turn, l = this.tilt; this.turn = this.tilt = 0
    let lo = 6, hi = 60
    for (let k = 0; k < 14; k++) {
      const d = (lo + hi) / 2; this.place(cam, { az, el, dist: d, x: 0, y: 0, z: 0 })
      const inside = [[5.3, 5.6], [5.3, -5.6], [-5.6, 5.6], [-5.6, -5.6]].every(([x, y]) => [0, 0.7].every(z => { this.P.set(x, y, z).project(cam); return Math.abs(this.P.x) < (this.wide && !this.whole ? 1.06 : 0.97) && Math.abs(this.P.y) < 0.97 }))
      inside ? hi = d : lo = d
    }
    this.turn = t; this.tilt = l
    return hi
  }
  /** free = the part of the picture that no text covers, in CSS pixels. */
  size(w, h, free) {
    this.w = w; this.h = h; this.free = free; this.wide = free.w / free.h > 0.95
    this.gl.setPixelRatio(this.ratio); this.gl.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.setViewOffset(w, h, w / 2 - (free.x + free.w / 2), h / 2 - (free.y + free.h / 2), w, h)
  }

  drag() {
    let from = null
    const c = this.canvas
    c.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, t: this.turn, l: this.tilt, far: false }; c.setPointerCapture(e.pointerId) })
    c.addEventListener('pointermove', e => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.hypot(dx, dy) > 6) from.far = true; if (from.far) { this.turn = from.t - dx * 0.006; if (e.pointerType === 'mouse') this.tilt = from.l + dy * 0.004; this.moved = performance.now() } })
    c.addEventListener('pointercancel', () => { from = null })
    c.addEventListener('pointerup', e => { const f = from; from = null; if (f && !f.far) { const i = this.pick(e); if (i !== null) this.onpick?.(i) } })
  }
  pick(e) {
    const b = this.canvas.getBoundingClientRect(), ray = this.ray ??= new THREE.Raycaster()
    ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, this.cam)
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.05), this.P)
    if (!hit) return null
    const row = 9 - Math.round((hit.x - 0.05) / GAP + 4.5), col = Math.round(hit.y / GAP + 4.5)
    return row < 0 || row > 9 || col < 0 || col > 9 ? null : row * 10 + col
  }

  /** Puts a finished film's fingertip path into the path texture, thinned to what the row can hold. */
  lay(i, r) {
    const { K } = this, d = this.path.image.data, [x, y] = cell(i), gap = Math.max(1, (r.n - 1) / (K - 1))
    r.gap = gap
    for (let k = 0; k < K; k++) { const f = Math.min(r.n - 1, Math.round(k * gap)) * 4, a = (i * K + k) * 4; d[a] = r.signal[f] + x; d[a + 1] = r.signal[f + 1] + y; d[a + 2] = r.signal[f + 2] }
    this.path.needsUpdate = true
  }

  /** rooms[i] = { film, n, state } or undefined; frames[i] = where that film is now (may lie between two frames). */
  draw(rooms, frames, dt, chosen, still) {
    const { M, P, R, R2, S, C } = this
    const solo = typeof this.what === 'number', one = solo ? cell(this.what) : null, veil = this.veil ??= new Float32Array(N).fill(1), slow = still ? 1 : 1 - Math.exp(-dt * 5)
    this.hush = (this.hush ?? 0) + ((solo ? 1 : 0) - (this.hush ?? 0)) * slow
    for (let i = 0; i < N; i++) {
      const r = rooms[i], [x, y] = cell(i), film = r?.film ?? this.idle, home = this.order(i), last = r ? r.n - 1 : 0
      const f = clamp(r ? frames[i] : 0, 0, last), a0 = r ? Math.floor(f) * FRAME : home * FRAME, a1 = r ? Math.min(last, Math.floor(f) + 1) * FRAME : a0, k = f % 1
      // Looking at one room: whatever stands between it and the camera shrinks away, and the other tables go quiet.
      const inFront = solo && x > one[0] + 0.5 && x < one[0] + 3 && y < one[1] + 0.6 && y > one[1] - 2.9
      veil[i] += ((inFront ? 0 : 1) - veil[i]) * slow; S.setScalar(Math.max(0.0001, veil[i]))
      const quiet = i === this.what ? 0 : this.hush * 0.78
      for (let m = 0; m < PARTS; m++) {
        const a = a0 + m * 7, b = a1 + m * 7, mix = q => (film[a + q] + (film[b + q] - film[a + q]) * k) / 1e4
        R.set(film[a + 3], film[a + 4], film[a + 5], film[a + 6]).normalize()
        if (k) R.slerp(R2.set(film[b + 3], film[b + 4], film[b + 5], film[b + 6]).normalize(), k)
        this.movers[m].setMatrixAt(i, M.compose(P.set(mix(0) * veil[i] + x, mix(1) * veil[i] + y, mix(2) * veil[i]), R, S))
      }
      const done = r ? ease((frames[i] - last) / 8) : 0, [t, e] = LIGHT[r?.state ?? 'failed']
      this.top.setColorAt(i, C.lerpColors(DARK, t, done).lerp(DARK, quiet))
      C.lerpColors(GREY, e, done).lerp(GREY, quiet); if (chosen === i) C.lerp(WHITE, done ? 0.35 : 0.8)
      this.edge.setColorAt(i, C)
      if (r?.signal && this.drawn[i] !== r) { this.lay(i, r); this.drawn[i] = r }
      const o = i * 4, u = this.info.image.data
      u[o] = r?.signal ? Math.min(this.K - 1, f / r.gap) : 0; u[o + 1] = 1 - (i === this.what ? 0 : this.hush * 0.9); u[o + 2] = done
      C.lerpColors(TRAIL, e, done); u[o + N * 4] = C.r; u[o + N * 4 + 1] = C.g; u[o + N * 4 + 2] = C.b
    }
    for (const o of [...this.movers, this.top, this.edge]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true }
    this.info.needsUpdate = true
    this.trail.material.uniforms.px.value.set(this.w * this.ratio / 2, this.h * this.ratio / 2); this.trail.material.uniforms.width.value = this.ratio * (typeof this.what === 'number' ? 3.4 : 1.8)
    if (!still) this.sway = (this.sway ?? 0) + dt
    const goal = this.aim(), k = still ? 1 : 1 - Math.exp(-dt * 2.6)
    for (const q in goal) this.pose[q] += (goal[q] - this.pose[q]) * k
    this.place(this.cam, this.pose)
    this.scene.fog.near = this.pose.dist + 4; this.scene.fog.far = this.pose.dist + 24
    this.gl.render(this.scene, this.cam)
  }

  /** Copies the middle of the free area into a small canvas, for the room panel. Call right after draw(). */
  mirror(to) {
    const w = Math.min(this.free.w, this.free.h * 16 / 9), h = w * 9 / 16, k = this.canvas.width / this.w
    to.getContext('2d').drawImage(this.canvas, (this.free.x + (this.free.w - w) / 2) * k, (this.free.y + (this.free.h - h) / 2) * k, w * k, h * k, 0, 0, to.width, to.height)
  }

  /** Drops detail when a device can't keep up. */
  lighten() {
    if (this.ratio > 1) this.ratio = Math.max(1, this.ratio * 0.7)
    else if (this.key.shadow.mapSize.x > 1024) { this.key.shadow.mapSize.setScalar(1024); this.key.shadow.map?.dispose(); this.key.shadow.map = null }
    else return false
    this.size(this.w, this.h, this.free); return true
  }

  /** A still for the share picture, from above, as a canvas. */
  still(w, h, free, rooms) {
    const keep = [this.w, this.h, this.free, this.ratio, this.what, this.pose, this.turn, this.tilt]
    const veil = this.veil, hush = this.hush; this.veil = null; this.hush = 0
    this.ratio = 1; this.whole = true; this.size(w, h, free); this.look('all', true)
    this.draw(rooms, rooms.map(r => r.n + 8), 0, null, true)
    const copy = document.createElement('canvas'); copy.width = w; copy.height = h; copy.getContext('2d').drawImage(this.canvas, 0, 0)
    ;[, , , this.ratio, this.what, this.pose, this.turn, this.tilt] = keep
    this.whole = false; this.veil = veil; this.hush = hush; this.size(keep[0], keep[1], keep[2])
    return copy
  }
}
const TRAIL = new THREE.Color('#8fb0ff')
const WHITE = new THREE.Color('#ffffff')
