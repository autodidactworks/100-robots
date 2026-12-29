// What a run is made of: which room each robot gets and what goes wrong in it. And the honest arithmetic about scores.
export const STRESS = [
  { name: 'Nothing goes wrong', trouble: {} },
  { name: 'Someone moves the cup', trouble: { nudge: true } },
  { name: 'The block slips', trouble: { slip: true } },
  { name: 'The camera is shaky', trouble: { shaky: true } },
  { name: 'All three at once', trouble: { nudge: true, slip: true, shaky: true } },
]
/** Stress test: the same 20 rooms five times, so the five rows differ in the trouble and in nothing else. */
export const jobOf = (i, trouble) => trouble === 'stress' ? { room: i, place: i % 20, trouble: STRESS[Math.floor(i / 20)].trouble } : { room: i, place: i, trouble }

/** Wilson 95% interval for `ok` passes in `n` random rooms, as whole numbers out of 100. */
export function interval(ok, n = 100) {
  const z = 1.96, p = ok / n, d = 1 + z * z / n, mid = (p + z * z / (2 * n)) / d, half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
  return [Math.max(0, Math.round((mid - half) * 100)), Math.min(100, Math.round((mid + half) * 100))]
}
/** Two programs in the same rooms: only rooms where they differ say anything (McNemar's exact test). */
export function compare(before, after) {
  let fixed = 0, broken = 0
  before.forEach((b, i) => { if (!b && after[i]) fixed++; if (b && !after[i]) broken++ })
  const n = fixed + broken; let term = 0.5 ** n, sum = 0 // chance of a split at least this uneven if the two were equally good
  for (let k = 0; k <= Math.min(fixed, broken); k++) { sum += term; term *= (n - k) / (k + 1) }
  return { fixed, broken, chance: Math.min(1, 2 * sum) }
}
