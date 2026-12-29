// Finds the first cause of a failure in the recorded physics. It never reads what the program said about itself.
export const FRAME = 126 // numbers in one film frame: 18 things x (position in 0.1 mm, rotation)
const CUP = 15 * 7, VASE = 16 * 7, BLOCK = 17 * 7

export const CAUSES = {
  vase: 'Hit the vase',
  cup: 'Knocked the cup over',
  luck: 'The slipping block knocked something over',
  miss: 'Never got hold of the block',
  dropped: 'Dropped the block and carried on',
  moved: 'Put it where the cup used to be',
  beside: 'Let go beside the cup',
  high: 'Let go too high above the cup',
  slid: 'The block slid off after a good release',
  lost: 'Lost the block on the way',
  holding: 'Stopped while still holding the block',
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
  const slip = r.steps.find(s => s.event && s.text.includes('slipped')), nudge = r.steps.find(s => s.event && s.text.includes('moved the cup'))
  const found = (cause, at, text) => ({ cause, at: Math.max(0, Math.min(n - 1, Math.round(at))), text })
  const lifted = f => q[f].touch && q[f].block[2] > 0.05

  // Something fell over: that ends the job, whatever came after.
  const fell = (lean, name) => {
    let f = q.findIndex(s => s[lean] < 0.7)
    if (f < 0) f = n - 1
    while (f > 0 && q[f][lean] < 0.995) f--
    if (slip && f >= slip.at && f < slip.at + 45 && !q[Math.min(n - 1, f + 2)].touch) return found('luck', f, `The block slipped out and knocked over the ${name}`)
    const s = q[f], carrying = lifted(f), d = flat(s.tip, s[name])
    if (d > 0.1) return found(name, f, `The arm itself hit the ${name}, with the fingertips ${cm(d)} away and ${cm(Math.max(0, s.tip[2]))} above the table`)
    return found(name, f, `The gripper hit the ${name} ${carrying ? 'while carrying the block' : 'with nothing in the fingers'}, fingertips ${cm(Math.max(0, s.tip[2]))} above the table and ${cm(d)} from the centre of the ${name}`)
  }
  if (r.why.startsWith('the vase')) return fell('vaseLean', 'vase')
  if (r.why.startsWith('the cup')) return fell('cupLean', 'cup')

  const release = (() => { for (let f = n - 1; f > 0; f--) if (lifted(f)) return f; return -1 })() // the last moment the block was in the fingers
  if (r.error && !r.error.startsWith('ran out of time')) return found('crash', r.steps.at(-1)?.at ?? 0, r.error)
  if (r.why.includes('still holding')) return found('holding', n - 26, 'The program ended with the block still between the fingers')
  if (release < 0) {
    const shut = r.steps.find(s => s.text === 'close'), s = shut && q[Math.min(n - 1, Math.round(shut.at))]
    return found('miss', shut?.at ?? n - 26, !shut ? 'The fingers never closed' : `The fingers closed ${cm(flat(s.tip, s.block))} to the side of the block and ${cm(Math.abs(s.tip[2] - s.block[2]))} ${s.tip[2] > s.block[2] ? 'above' : 'below'} its centre`)
  }
  if (r.error) return found('time', n - 26, 'The program was still trying after two minutes')
  if (slip && release <= slip.at + 12) return found('dropped', slip.at, 'The block slipped out of the fingers and was never picked up again')
  // Let go: was the last thing the robot did there an open()?
  const open = r.steps.findLast(s => s.text === 'open' && s.at <= release + 3 && s.at > release - 30)
  const s = q[Math.min(n - 1, open ? Math.round(open.at) : release)], up = s.block[2] - 0.122
  if (!open) return found('lost', release, `The block left the fingers ${cm(s.gap)} from the cup, without an open()`)
  if (s.gap > 0.025) {
    const before = nudge && open.at > nudge.at ? q[Math.max(0, Math.round(nudge.at) - 1)].cup : null
    if (before && flat(s.block, before) < flat(s.block, s.cup)) return found('moved', open.at, `It let go ${cm(flat(s.block, before))} from where the cup had been. The cup had moved ${cm(flat(before, s.cup))}`)
    return found('beside', open.at, `It let go ${cm(s.gap)} to the side of the cup`)
  }
  if (up > 0.015) return found('high', open.at, `It let go ${cm(up)} above the cup, and the block bounced off`)
  return found('slid', open.at, `It let go ${cm(s.gap)} off centre and ${cm(Math.max(0, up))} above the cup, and the block still came off`)
}
