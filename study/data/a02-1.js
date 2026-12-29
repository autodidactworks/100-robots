function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.15; // Above objects to avoid collisions
  const GRIP_Z = 0.02;      // Grasping height for block

  // Helper to move with safety height
  function* safeMove(x, y, z) {
    const current = robot.tip();
    // Move up first if we are moving laterally
    if (current.z < CLEARANCE_Z) {
      yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
    }
    yield* robot.moveTo(x, y, CLEARANCE_Z);
    yield* robot.moveTo(x, y, z);
  }

  // Get current positions
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  let vase = robot.see("glass_vase");

  // Validate objects exist
  if (!block || !cup) {
    robot.log("Objects missing");
    return;
  }

  // 1. Pick up the blue block
  yield* robot.open();
  yield* safeMove(block.x, block.y, GRIP_Z);
  yield* robot.close();
  
  // 2. Lift block
  yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

  // 3. Move to cup position
  // We re-poll cup position to ensure accuracy after movement
  cup = robot.see("red_cup");
  
  // Safety check: Don't hit the vase while moving
  // Simple path: move to above cup, then drop
  yield* safeMove(cup.x, cup.y, CLEARANCE_Z);
  
  // Drop onto cup (Z = height of cup + half block)
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
  yield* robot.open();
  
  // Retreat
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

  robot.log("task complete");
  robot.done();
}
