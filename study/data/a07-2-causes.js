function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.18; // Increased for safety

  // Verify if object is still held
  function isHeld(objName) {
    const tip = robot.tip();
    const obj = robot.see(objName);
    if (!obj) return false;
    // If the object center is within 5cm of the fingertip, it's held
    const dist = Math.sqrt(Math.pow(tip.x - obj.x, 2) + Math.pow(tip.y - obj.y, 2));
    return dist < 0.05;
  }

  // Safe pathing to avoid the vase
  function* moveToSafe(targetX, targetY, targetZ) {
    const vase = robot.see('glass_vase');
    const tip = robot.tip();
    
    // Check if straight line path hits the vase (naive cylinder clearance)
    if (vase && Math.abs(targetX - vase.x) < 0.15 && Math.abs(targetY - vase.y) < 0.15) {
      // Move to a waypoint clear of the vase before moving to target
      const waypointX = (tip.x + targetX) / 2 + 0.2;
      yield* robot.moveTo(waypointX, tip.y, HOVER_Z);
    }
    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  // Main control loop
  let stacked = false;
  while (!stacked) {
    const block = robot.see('blue_block');
    const cup = robot.see('red_cup');
    
    if (!block || !cup) continue;

    // 1. Pick up
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, HOVER_Z);
    yield* robot.moveTo(block.x, block.y, 0.02);
    yield* robot.close();
    
    // Validate pick
    if (!isHeld('blue_block')) continue;

    yield* robot.moveTo(block.x, block.y, HOVER_Z);

    // 2. Refresh cup location (handles moving targets)
    const currentCup = robot.see('red_cup');
    if (!currentCup) continue;

    // 3. Move and stack
    yield* moveToSafe(currentCup.x, currentCup.y, HOVER_Z);
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
    
    // Final check before releasing
    if (isHeld('blue_block')) {
      yield* robot.open();
      yield* robot.moveTo(currentCup.x, currentCup.y, HOVER_Z);
      
      // Verify final state
      const finalBlock = robot.see('blue_block');
      const finalCup = robot.see('red_cup');
      const dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
      
      if (dist < 0.04) {
        stacked = true;
      }
    }
  }

  robot.log("task complete");
  robot.done();
}
