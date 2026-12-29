// Finds the first cause of a failure in the recorded physics. It never reads what the program said about itself, apart from an error message.
export const FRAME = 126 // numbers in one film frame: 18 things x (position in 0.1 mm, rotation)
const CUP = 15 * 7, VASE = 16 * 7, BLOCK = 17 * 7

export const CAUSES = {
  vase: 'Hit the vase',
  cup: 'Knocked the cup over',
  luck: 'The slipping block knocked something over',
  miss: 'Never got hold of the block',
  dropped: 'The block slipped and it never got it back',
  moved: 'The cup was moved and it didn’t notice',
  beside: 'Let go beside the cup',
  high: 'Let go too high above the cup',
  slid: 'The block came off after the release',
  lost: 'Lost the block on the way',
  holding: 'Stopped while still holding the block',
  touching: 'Left the fingers against the block',
  crash: 'The code stopped with an error',
  time: 'Ran out of time',
}

/** Named measurements at one film frame, in metres. */
export function reading(r, f) {
  const a = f * FRAME, at = o => [r.film[a + o] / 1e4, r.film[a + o + 1] / 1e4, r.film[a + o + 2] / 1e4]
  const lean = o => 1 - 2 * ((r.film[a + o + 3] / 32767) ** 2 + (r.film[a + o + 4] / 32767) ** 2) // 1 = upright, 0 = lying down
  const cup = at(CUP), vase = at(VASE), block = at(BLOCK), s = r.signal
  return { cup, vase, block, cupLean: lean(CUP), vaseLean: lean(VASE), tip: [s[f * 4], s[f * 4 + 1], s[f * 4 + 2]], touch: s[f * 4 + 3] > 0, gap: Math.hypot(block[0] - cup[0], block[1] - cup[1]) }
}
/** How often each cause came up, most common first: [[cause, count], ...]. */
export function tally(rooms) {
  const n = {}
  for (const r of rooms) if (r.cause) n[r.cause.cause] = (n[r.cause.cause] ?? 0) + 1
  return Object.entries(n).sort((a, b) => b[1] - a[1])
}
const flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), cm = m => `${(m * 100).toFixed(1)} cm`

/** { cause, at (film frame), text } for a failed room, or null when the robot did the job. */
export function diagnose(r) {
  if (r.ok) return null
  const n = r.film.length / FRAME, q = Array.from({ length: n }, (_, f) => reading(r, f)), last = q[n - 1]
  const event = word => r.steps.find(s => s.event && s.text.includes(word)), slip = event('slipped'), nudge = event('moved the cup')
  const frame = at => Math.max(0, Math.min(n - 1, Math.round(at))), late = r.error.startsWith('ran out of time'), crashed = r.error && !late
  const found = (cause, at, text) => ({ cause, at: frame(at), text: crashed && cause !== 'crash' ? `${text}. Then the code stopped with an error: ${r.error}` : text })

  // Were the fingers told to be shut at each frame? In the hand = shut, touching, close to the fingertips.
  const shut = new Uint8Array(n)
  r.steps.forEach(s => { if (s.text === 'close' || s.text === 'open') shut.fill(+(s.text === 'close'), frame(s.at)) })
  const inHand = f => shut[f] && q[f].touch && Math.hypot(...q[f].tip.map((v, k) => v - q[f].block[k])) < 0.04

  // Something fell over: that ends the job, whatever came after. If both fell, the first one counts.
  const fall = (lean, name) => {
    if (last[lean] > 0.9 && last[name][2] > 0.04) return null
    let f = q.findIndex(s => s[lean] < 0.7 || s[name][2] < -0.01)
    if (f < 0) f = n - 1
    while (f > 0 && (q[f][lean] < 0.995 || q[f][name][2] < 0)) f--
    return { f, lean, name }
  }
  const first = [fall('vaseLean', 'vase'), fall('cupLean', 'cup')].filter(Boolean).sort((a, b) => a.f - b.f)[0]
  if (first && /knocked over/.test(r.why)) {
    const { f, name } = first, s = q[f], d = flat(s.tip, s[name])
    if (slip && f >= slip.at && f < slip.at + 45 && !q[frame(f + 2)].touch) return found('luck', f, `The block slipped out and knocked over the ${name}`)
    if (d > 0.1) return found(name, f, `The arm itself hit the ${name}, with the fingertips ${cm(d)} away and ${cm(Math.max(0, s.tip[2]))} above the table`)
    return found(name, f, `The gripper hit the ${name} ${inHand(f) ? 'while carrying the block' : 'with nothing in the fingers'}, fingertips ${cm(Math.max(0, s.tip[2]))} above the table and ${cm(d)} from the centre of the ${name}`)
  }

  let release = -1, carried = false // release: the last frame with the block in the hand
  for (let f = 0; f < n; f++) if (inHand(f)) { release = f; carried ||= q[f].block[2] > 0.035 }
  const crash = () => found('crash', r.steps.at(-1)?.at ?? 0, `The code stopped with an error: ${r.error}`)
  if (!carried) {
    const tries = r.steps.filter(s => s.text === 'close').map(s => { const f = frame(s.at + 10), { tip, block } = q[f]; return { at: s.at, side: flat(tip, block), up: tip[2] - block[2] } }).sort((a, b) => Math.hypot(a.side, a.up) - Math.hypot(b.side, b.up)), t = tries[0]
    if (!t) return crashed ? crash() : found('miss', n - 26, late ? 'Two minutes went by and the fingers never closed' : 'The fingers never closed')
    return found('miss', t.at, `${tries.length > 1 ? `The best of ${tries.length} tries closed the fingers` : 'The fingers closed'} ${cm(t.side)} to the side of the block and ${cm(Math.abs(t.up))} ${t.up > 0 ? 'above' : 'below'} its centre`)
  }
  if (slip && release <= slip.at + 12) {
    const again = r.steps.some(s => s.text === 'close' && s.at > slip.at)
    return found('dropped', slip.at, `The block slipped out of the fingers, and ${again ? 'the arm tried again but never got it back' : 'the program carried on without it'}`)
  }
  if (late) return found('time', n - 26, 'The program was still trying after two minutes')
  if (release > n - 30) return crashed ? crash() : found('holding', n - 26, 'The program ended with the block still between the fingers')
  const open = r.steps.findLast(s => s.text === 'open' && s.at >= release - 3 && s.at <= release + 4)
  const s = q[frame(open ? open.at : release)], up = s.block[2] - 0.122
  if (!open) return found('lost', release, `The block left the closed fingers ${cm(s.gap)} from the cup`)
  if (s.gap > 0.025) {
    const before = nudge && open.at > nudge.at ? q[frame(nudge.at - 1)].cup : null
    if (before && flat(s.block, before) < flat(s.block, s.cup)) return found('moved', open.at, `It let go ${cm(flat(s.block, before))} from where the cup had been. The cup had moved ${cm(flat(before, s.cup))}`)
    return found('beside', open.at, `It let go ${cm(s.gap)} to the side of the cup, with the block ${cm(Math.max(0, s.block[2] - 0.022))} above the table`)
  }
  if (r.why.includes('fingers are still on')) return found('touching', n - 26, 'The block was on the cup, but the fingers were still against it')
  if (crashed) return crash()
  return found(up > 0.03 ? 'high' : 'slid', open.at, `It let go ${cm(Math.max(0, up))} above the cup and ${cm(s.gap)} off centre, and the block did not stay on`)
}
