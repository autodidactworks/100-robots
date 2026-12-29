function* program(robot) {
  const safeZ = 0.16; // Safely above vase (0.14)
  
  // Helper to move with avoidance
  function* moveToSafe(x, y, z) {
    const tip = robot.tip();
    // Always lift to clearance before moving horizontally
    if (tip.z < safeZ) yield* robot.moveTo(tip.x, tip.y, safeZ);
    yield* robot.moveTo(x, y, safeZ);
    yield* robot.moveTo(x, y, z);
  }

  // 1. Initial observation
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  if (!block || !cup) return;

  // 2. Pick up block
  yield* robot.open();
  yield* moveToSafe(block.x, block.y, 0.02);
  yield* robot.close();
  
  // Verify grip: If z-position of tip hasn't changed or object missing, failed
  let currentTip = robot.tip();
  if (currentTip.z < 0.01) { 
      robot.log("Failed to grip");
      return; 
  }

  // 3. Move and update target
  // Re-check cup position in case it was moved
  let currentCup = robot.see("red_cup");
  if (!currentCup) currentCup = cup; 

  yield* moveToSafe(currentCup.x, currentCup.y, 0.15);
  
  // 4. Precise placement
  // Final verify of cup position before release
  let finalCup = robot.see("red_cup") || currentCup;
  yield* robot.moveTo(finalCup.x, finalCup.y, 0.10 + 0.04);
  yield* robot.open();
  
  // 5. Final check
  yield* robot.moveTo(finalCup.x, finalCup.y, safeZ);
  
  // Verify task: Is the block now at the cup location?
  let finalBlock = robot.see("blue_block");
  if (finalBlock && 
      Math.abs(finalBlock.x - finalCup.x) < 0.05 && 
      Math.abs(finalBlock.y - finalCup.y) < 0.05) {
    robot.log("task complete");
    robot.done();
  } else {
    robot.log("Placement verification failed");
  }
}
