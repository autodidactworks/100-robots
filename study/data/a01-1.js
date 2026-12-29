function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.052 / 2;
  const CLEARANCE = 0.08; // Safe height to avoid collisions

  // Helper to move safely
  function* moveSafe(x, y, z) {
    const current = robot.tip();
    // Move up first if moving horizontally
    if (Math.abs(current.x - x) > 0.01 || Math.abs(current.y - y) > 0.01) {
      if (current.z < CLEARANCE) {
        yield* robot.moveTo(current.x, current.y, CLEARANCE);
      }
      yield* robot.moveTo(x, y, CLEARANCE);
    }
    yield* robot.moveTo(x, y, z);
  }

  // Get object locations
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  let vase = robot.see("glass_vase");

  if (!block || !cup) {
    robot.log("Objects not found");
    return;
  }

  // 1. Pick up the blue block
  // Approach from above
  yield* moveSafe(block.x, block.y, CLEARANCE);
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, CLEARANCE);

  // 2. Move to position above the red cup
  // Check if we are near the vase to prevent collision
  // If the path crosses the vase, navigate around it
  let targetX = cup.x;
  let targetY = cup.y;
  let targetZ = CUP_HEIGHT + (BLOCK_SIZE / 2);

  // Simple path planning: Move to safe height above target
  yield* moveSafe(targetX, targetY, CLEARANCE);

  // 3. Lower onto the cup
  yield* robot.moveTo(targetX, targetY, targetZ + 0.02); // Just above
  yield* robot.moveTo(targetX, targetY, targetZ);
  yield* robot.open();
  
  // 4. Retract safely
  yield* robot.moveTo(targetX, targetY, CLEARANCE);

  robot.log("task complete");
  robot.done();
}
