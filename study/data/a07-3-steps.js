function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.20;

  function* safeMove(x, y, z) {
    // Always move to hover height to avoid knocking things over
    const pos = robot.tip();
    if (pos.z < HOVER_Z) yield* robot.moveTo(pos.x, pos.y, HOVER_Z);
    
    // Check if the path is dangerous (too close to vase)
    const vase = robot.see('glass_vase');
    if (vase) {
      const distToVase = Math.sqrt(Math.pow(x - vase.x, 2) + Math.pow(y - vase.y, 2));
      if (distToVase < 0.12) {
        // If target is too close to vase, move to a safe intermediate spot
        yield* robot.moveTo(vase.x + 0.15, vase.y + 0.15, HOVER_Z);
      }
    }
    
    yield* robot.moveTo(x, y, HOVER_Z);
    yield* robot.moveTo(x, y, z);
  }

  // 1. Pick up block
  let block = robot.see('blue_block');
  yield* robot.open();
  yield* safeMove(block.x, block.y, BLOCK_HEIGHT / 2);
  yield* robot.close();

  // Check if held
  let held = robot.see('blue_block');
  if (!held || held.z < 0.10) {
    robot.log("Failed to grasp");
    return;
  }

  // 2. Move to cup with updated coordinates
  let cup = robot.see('red_cup');
  yield* safeMove(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);

  // 3. Final verification before dropping
  let finalCup = robot.see('red_cup');
  let finalBlock = robot.see('blue_block');
  
  if (finalCup && finalBlock) {
    // Only drop if we are directly over the cup
    yield* robot.open();
    yield* robot.moveTo(finalCup.x, finalCup.y, HOVER_Z);
    
    // Check results
    let b = robot.see('blue_block');
    let c = robot.see('red_cup');
    if (b && c && Math.abs(b.x - c.x) < 0.04 && Math.abs(b.y - c.y) < 0.04) {
      robot.log("task complete");
      robot.done();
    }
  }
}
