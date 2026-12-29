function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.16; // Above the vase (0.14) and cup (0.10)

  // Returns true if the block is held (inferred by gripper being closed at height)
  // Re-reads to ensure we aren't chasing ghosts
  function* ensureGrip() {
    let b = robot.see("blue_block");
    let t = robot.tip();
    // If the block is close to the gripper's tip, we have it
    return b && Math.abs(b.x - t.x) < 0.03 && Math.abs(b.y - t.y) < 0.03 && b.z > 0.02;
  }

  while (true) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    if (!block || !cup) continue;

    // 1. Approach and Grab
    yield* robot.moveTo(block.x, block.y, SAFE_Z);
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, SAFE_Z);

    // Verify hold
    if (!(yield* ensureGrip())) continue;

    // 2. Approach Cup (re-reading cup location in case it moved)
    cup = robot.see("red_cup");
    if (!cup) continue;

    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    
    // Check for vase collision risk: if vase is between current pos and cup
    // We stay at SAFE_Z to clear the vase height (14cm) entirely
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.02);
    
    // Release
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

    // 3. Final Verification
    // If the block center is now near the cup, task is done
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    if (finalBlock && finalCup) {
      let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
      if (dist < 0.03 && finalBlock.z > CUP_HEIGHT) {
        robot.log("task complete");
        robot.done();
        return;
      }
    }
    // If failed, loop restarts and tries again
  }
}
