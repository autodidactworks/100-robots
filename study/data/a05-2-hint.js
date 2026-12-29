function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const APPROACH_HEIGHT = 0.18; // Increased clearance for safety

  // Helper to move safely
  function* safeMove(x, y, z) {
    const current = robot.tip();
    // Always clear the table before traveling horizontally
    if (current.z < APPROACH_HEIGHT) {
      yield* robot.moveTo(current.x, current.y, APPROACH_HEIGHT);
    }
    yield* robot.moveTo(x, y, APPROACH_HEIGHT);
    yield* robot.moveTo(x, y, z);
  }

  // Loop to handle potential slips or placement failures
  let attempts = 0;
  while (attempts < 5) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    
    if (!block || !cup) {
      robot.log("Objects lost");
      break;
    }

    // Attempt to pick up the block
    yield* robot.open();
    yield* safeMove(block.x, block.y, BLOCK_HEIGHT / 2);
    yield* robot.close();

    // Verify hold: if tip Z is too high, gripper is empty
    let postPick = robot.tip();
    if (postPick.z > BLOCK_HEIGHT) {
      // Re-verify positions before dropping
      let currentCup = robot.see("red_cup");
      if (currentCup) {
        yield* safeMove(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
        yield* robot.open();
        
        // Final verification check
        yield* robot.moveTo(currentCup.x, currentCup.y, APPROACH_HEIGHT);
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        
        // If block is now near cup center, we succeeded
        const dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
        if (dist < 0.05) {
          robot.log("task complete");
          robot.done();
          return;
        }
      }
    }
    attempts++;
    yield* robot.open(); // Reset
  }
}
