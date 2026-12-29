function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.20; // Safe clearance height above all objects

  // Helper to ensure we don't drag the gripper through obstacles
  function* moveToSafe(x, y, z) {
    const tip = robot.tip();
    // Always move to safe height before traversing
    if (tip.z < SAFE_Z) {
      yield* robot.moveTo(tip.x, tip.y, SAFE_Z);
    }
    yield* robot.moveTo(x, y, SAFE_Z);
    yield* robot.moveTo(x, y, z);
  }

  // 1. Setup
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  
  if (!block || !cup) {
    robot.log("Objects not found");
    return;
  }

  // 2. Pick up the block
  yield* robot.open();
  yield* moveToSafe(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  // Lift block clear of table
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // 3. Move to cup area
  // Re-poll cup in case it moved or to get precise current location
  cup = robot.see("red_cup");
  if (cup) {
    // Approach above the cup
    yield* moveToSafe(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
    
    // Lower carefully onto the cup
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + 0.01);
    
    // 4. Release
    yield* robot.open();
    
    // 5. Retract vertically to ensure we don't knock the block off
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
  }

  robot.log("task complete");
  robot.done();
}
