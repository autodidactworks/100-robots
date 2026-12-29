function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.18; // Increased clearance for safety

  // Helper to ensure we don't hit the vase while moving
  function* safeMove(x, y, z) {
    const vase = robot.see('glass_vase');
    const tip = robot.tip();
    
    // If the straight path is dangerous (too close to vase), move via a midpoint
    if (vase) {
      const distToVase = Math.sqrt(Math.pow(x - vase.x, 2) + Math.pow(y - vase.y, 2));
      if (distToVase < 0.12) { 
        // Move to a clearance point offset from the vase
        const dx = x - vase.x;
        const dy = y - vase.y;
        const offset = 0.15 / Math.sqrt(dx * dx + dy * dy);
        yield* robot.moveTo(vase.x + dx * offset, vase.y + dy * offset, HOVER_Z);
      }
    }
    yield* robot.moveTo(x, y, z);
  }

  while (true) {
    const block = robot.see('blue_block');
    const cup = robot.see('red_cup');
    
    if (!block || !cup) continue;

    // Check if we already have the block (gripper is closed and tip is near block)
    const tip = robot.tip();
    const holdingBlock = Math.sqrt(Math.pow(tip.x - block.x, 2) + Math.pow(tip.y - block.y, 2)) < 0.03 && tip.z > 0.05;

    if (!holdingBlock) {
      yield* robot.open();
      yield* safeMove(block.x, block.y, HOVER_Z);
      yield* robot.moveTo(block.x, block.y, 0.02);
      yield* robot.close();
      yield* robot.moveTo(block.x, block.y, HOVER_Z);
      continue; // Re-verify positions after picking up
    }

    // Verify cup position has not moved significantly
    const currentCup = robot.see('red_cup');
    if (!currentCup) continue;

    // Move to hover above current cup position
    yield* safeMove(currentCup.x, currentCup.y, HOVER_Z);

    // Final precision move
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_HEIGHT);
    yield* robot.open();
    
    // Confirm task
    yield* robot.moveTo(currentCup.x, currentCup.y, HOVER_Z);
    robot.log("task complete");
    robot.done();
    break;
  }
}
