function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.16; // Sufficiently above obstacles (vase is 0.14)

  // Helper to safely navigate around the workspace
  function* safeMove(x, y, z) {
    const current = robot.tip();
    // Always lift to safe height if moving across the table
    if (current.z < SAFE_Z) {
      yield* robot.moveTo(current.x, current.y, SAFE_Z);
    }
    yield* robot.moveTo(x, y, SAFE_Z);
    yield* robot.moveTo(x, y, z);
  }

  // Main control loop to handle slipping or moving objects
  let taskCompleted = false;
  let attempts = 0;

  while (!taskCompleted && attempts < 10) {
    attempts++;
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");

    if (!block || !cup) continue;

    // 1. Pick up block
    yield* safeMove(block.x, block.y, SAFE_Z);
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    
    // Verify grip: If tip is too high, we missed or it slipped
    let tip = robot.tip();
    if (tip.z < BLOCK_SIZE) {
      // Re-verify if block is actually held by checking if it moved with the arm
      yield* robot.moveTo(tip.x, tip.y, SAFE_Z);
      let newBlock = robot.see("blue_block");
      if (newBlock && Math.sqrt(Math.pow(newBlock.x - tip.x, 2) + Math.pow(newBlock.y - tip.y, 2)) < 0.05) {
        // Block is still on table, retry
        continue;
      }
    }

    // 2. Refresh cup location (in case it moved)
    cup = robot.see("red_cup");
    if (!cup) continue;

    // 3. Stack
    yield* safeMove(cup.x, cup.y, SAFE_Z);
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
    yield* robot.open();
    
    // 4. Verify completion
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    
    // Final check: did we succeed? 
    // If the block is now at the cup location, we are done.
    let finalBlock = robot.see("blue_block");
    if (finalBlock && Math.abs(finalBlock.x - cup.x) < 0.03 && Math.abs(finalBlock.y - cup.y) < 0.03) {
      taskCompleted = true;
    }
  }

  if (taskCompleted) {
    robot.log("task complete");
    robot.done();
  }
}
