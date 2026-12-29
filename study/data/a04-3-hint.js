function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.16; // Safely above the 14cm vase
  const MAX_RETRIES = 10;

  // Function to ensure we are not holding the block if we need to restart
  function* resetGripper() {
    yield* robot.open();
  }

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    // 1. Locate items
    let blueBlock = robot.see("blue_block");
    let redCup = robot.see("red_cup");
    
    if (!blueBlock || !redCup) {
      yield* robot.moveTo(0.4, 0, CLEARANCE_Z);
      continue;
    }

    // 2. Approach and grab block
    yield* robot.moveTo(blueBlock.x, blueBlock.y, CLEARANCE_Z);
    yield* robot.open();
    yield* robot.moveTo(blueBlock.x, blueBlock.y, 0.02);
    yield* robot.close();
    
    // Verify we actually have the block
    let blockAfterGrab = robot.see("blue_block");
    // If the block moved significantly from where it was, we probably missed/dropped it
    if (!blockAfterGrab || Math.abs(blockAfterGrab.x - blueBlock.x) > 0.02) {
      yield* resetGripper();
      continue;
    }

    // 3. Move to cup with constant re-polling
    yield* robot.moveTo(blueBlock.x, blueBlock.y, CLEARANCE_Z);
    
    let currentCup = robot.see("red_cup");
    if (!currentCup) continue;

    // Move to hover over the cup
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE_Z);
    
    // Final precision move: check cup location one last time
    currentCup = robot.see("red_cup");
    if (!currentCup) continue;

    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
    yield* robot.open();
    
    // 4. Retreat safely
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE_Z);

    // 5. Success Check: Ensure block is no longer at its original location 
    // and is now near the cup's coordinates (within tolerance)
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    if (finalBlock && finalCup && 
        Math.abs(finalBlock.x - finalCup.x) < 0.04 && 
        Math.abs(finalBlock.y - finalCup.y) < 0.04) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
