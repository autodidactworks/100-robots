function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.15; // Safe height to clear objects

  // Helper to move to a position with a hover buffer to avoid collisions
  function* safeMove(x, y, z) {
    const current = robot.tip();
    // Move up first if we are below the hover height
    if (current.z < HOVER_Z) {
      yield* robot.moveTo(current.x, current.y, HOVER_Z);
    }
    // Move to XY coordinates at safe height
    yield* robot.moveTo(x, y, HOVER_Z);
    // Finally move to target Z
    yield* robot.moveTo(x, y, z);
  }

  // Get current positions
  const block = robot.see('blue_block');
  const cup = robot.see('red_cup');
  const vase = robot.see('glass_vase');

  if (!block || !cup) {
    robot.log("Missing required objects");
    return;
  }

  // 1. Pick up the blue block
  yield* robot.open();
  yield* safeMove(block.x, block.y, BLOCK_HEIGHT / 2);
  yield* robot.close();
  
  // Lift block
  yield* robot.moveTo(block.x, block.y, HOVER_Z);

  // 2. Approach cup, ensuring we don't hit the vase
  // Calculate path: if the path to cup intersects vase, arc around
  // Simple approach: go to hover above cup, check vase distance
  const targetX = cup.x;
  const targetY = cup.y;
  
  // Basic collision avoidance check
  if (vase) {
    const distToVase = Math.sqrt(Math.pow(targetX - vase.x, 2) + Math.pow(targetY - vase.y, 2));
    if (distToVase < 0.15) { // If too close to vase, offset approach
      yield* safeMove(targetX + 0.15, targetY, HOVER_Z);
    }
  }

  // 3. Stack on cup
  yield* safeMove(targetX, targetY, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  yield* robot.open();
  
  // 4. Retreat and finish
  yield* robot.moveTo(targetX, targetY, HOVER_Z);
  robot.log("task complete");
  robot.done();
}
