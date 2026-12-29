function* program(robot) {
  // Written with full knowledge of the simulator. Looks after every move, keeps clear of the vase, and says done only when it is.
  const HIGH = 0.26, LOW = 0.075
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const see = n => robot.see(n)

  // Fly in a straight line, or round the vase when the line passes close to it.
  function* fly(x, y, z) {
    const from = robot.tip(), v = see('glass_vase'), dx = x - from.x, dy = y - from.y, len = Math.hypot(dx, dy)
    if (len > 0.02) {
      const t = Math.max(0, Math.min(1, ((v.x - from.x) * dx + (v.y - from.y) * dy) / len ** 2))
      const px = from.x + dx * t - v.x, py = from.y + dy * t - v.y, gap = Math.hypot(px, py)
      if (gap < 0.11 && t > 0.05 && t < 0.95) {
        const options = [1, -1].map(s => ({ x: v.x - s * dy / len * 0.13, y: v.y + s * dx / len * 0.13 }))
        const free = options.filter(o => o.x > 0.24 && o.x < 0.62 && o.y > -0.3 && o.y < 0.36)
        const o = (free.length ? free : options).sort((a, b) => far(a, from) + far(a, { x, y }) - far(b, from) - far(b, { x, y }))[0]
        yield* robot.moveTo(o.x, o.y, z)
      }
    }
    yield* robot.moveTo(x, y, z)
  }

  for (let k = 0; k < 12; k++) {
    let b = see('blue_block'), c = see('red_cup')
    if (b.z > 0.1 && far(b, c) < 0.03) return robot.done()
    if (Math.hypot(b.x, b.y) > 0.75) return robot.log('The block is out of reach, giving up')
    yield* robot.open()
    let t = robot.tip()
    yield* robot.moveTo(t.x, t.y, HIGH)
    b = see('blue_block')
    yield* fly(b.x, b.y, HIGH)
    b = see('blue_block')
    yield* robot.moveTo(b.x, b.y, b.z)
    yield* robot.close()
    yield* robot.moveTo(b.x, b.y, HIGH)
    if (see('blue_block').z < 0.15) continue
    c = see('red_cup')
    yield* fly(c.x, c.y, HIGH)
    for (let n = 0; n < 3 && far(see('red_cup'), robot.tip()) > 0.006; n++) { c = see('red_cup'); yield* robot.moveTo(c.x, c.y, HIGH) }
    b = see('blue_block'); t = robot.tip(); c = see('red_cup')
    if (b.z < 0.15) continue
    yield* robot.moveTo(c.x + t.x - b.x, c.y + t.y - b.y, 0.125 + t.z - b.z)
    yield* robot.open()
    yield* robot.moveTo(c.x, c.y, HIGH)
  }
}
