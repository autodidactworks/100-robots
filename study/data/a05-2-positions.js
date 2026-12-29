function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_HEIGHT = 0.20; // Must clear 14cm vase

  for (let attempt = 0; attempt < 3; attempt++) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    
    // 1. Pick up attempt
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, SAFE_HEIGHT);
    yield* robot.moveTo(block.x, block.y, block.z);
    yield* robot.close();
    
    // Verify pick
    yield* robot.moveTo(block.x, block.y, SAFE_HEIGHT);
    let held = robot.tip();
    let distToBlock = Math.hypot(held.x - block.x, held.y - block.y);
    if (distToBlock > 0.03) continue; // Failed to grab, retry

    // 2. Place attempt
    cup = robot.see("red_cup");
    yield* robot.moveTo(cup.x, cup.y, SAFE_HEIGHT);
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, SAFE_HEIGHT);

    // 3. Final Verification
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
    
    // If block is centered on cup and elevated, we succeeded
    if (dist < 0.03 && finalBlock.z > 0.08) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
