function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const APPROACH_Z = 0.16;

  // Helper to maintain clearance and avoid collisions with the vase
  function* moveToSafe(x, y, z) {
    const pos = robot.tip();
    // If we are currently below clearance, move up first
    if (pos.z < APPROACH_Z) {
      yield* robot.moveTo(pos.x, pos.y, APPROACH_Z);
    }
    // Move to target approach point
    yield* robot.moveTo(x, y, APPROACH_Z);
    // Move to final depth
    yield* robot.moveTo(x, y, z);
  }

  // The task is iterative: we must verify state at every step because 
  // objects can be moved by external factors.
  let taskComplete = false;
  let retries = 0;

  while (!taskComplete && retries < 10) {
    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");
    const vase = robot.see("glass_vase");

    if (!block || !cup) {
      retries++;
      continue;
    }

    // 1. Pick up the block
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();

    // Verify pick: if gripper is closed but block is gone, loop again
    const postPick = robot.tip();
    if (postPick.z < BLOCK_SIZE) { 
      // Failed to pick (or block moved)
      retries++;
      continue;
    }

    // 2. Move to cup (re-checking cup position to account for movement)
    const currentCup = robot.see("red_cup");
    if (!currentCup) {
      retries++;
      continue;
    }

    // Move to drop position
    yield* moveToSafe(currentCup.x, currentCup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));

    // 3. Drop
    yield* robot.open();
    
    // 4. Verify completion
    yield* robot.moveTo(currentCup.x, currentCup.y, APPROACH_Z);
    
    const finalBlock = robot.see("blue_block");
    const finalCup = robot.see("red_cup");
    
    // Check if block is centered on cup (within 3cm tolerance)
    const dx = finalBlock.x - finalCup.x;
    const dy = finalBlock.y - finalCup.y;
    if (Math.sqrt(dx * dx + dy * dy) < 0.03) {
      taskComplete = true;
    } else {
      retries++;
    }
  }

  if (taskComplete) {
    robot.log("task complete");
    robot.done();
  }
}
