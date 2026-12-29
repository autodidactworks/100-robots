function* program(robot) {
  const APPROACH_Z = 0.15;
  const BLOCK_HALF_Z = 0.022;
  const CUP_TOP_Z = 0.10;

  // Helper: Move safely in a high arc to avoid hitting the vase or cup
  function* moveToSafe(targetX, targetY, targetZ) {
    yield* robot.moveTo(targetX, targetY, APPROACH_Z);
    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  // Loop until successful or run out of time
  for (let attempt = 0; attempt < 3; attempt++) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");

    // 1. Grab the block
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, BLOCK_HALF_Z);
    yield* robot.close();

    // 2. Lift and verify we have it (if X/Y move, we have the block)
    yield* robot.moveTo(block.x, block.y, APPROACH_Z);
    let liftCheck = robot.tip();
    // If the robot successfully lifted to approach height, proceed.
    // If it's still at 0.022, the grip failed.
    if (liftCheck.z < 0.10) continue;

    // 3. Move to target with dynamic re-sensing
    // Re-check cup position in case someone moved it
    let currentCup = robot.see("red_cup");
    yield* moveToSafe(currentCup.x, currentCup.y, APPROACH_Z);
    
    // 4. Place on top of cup
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_TOP_Z + BLOCK_HALF_Z);
    yield* robot.open();
    
    // 5. Verification
    yield* robot.moveTo(currentCup.x, currentCup.y, APPROACH_Z);
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);

    if (dist < 0.05) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
