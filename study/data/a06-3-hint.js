function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const LIFT_HEIGHT = 0.18;
  const SAFE_Z = 0.20;

  // Function to verify if we are still holding the block
  const isHolding = () => {
    const b = robot.see("blue_block");
    const t = robot.tip();
    // If the block is right where our fingertips are, we have it.
    // Otherwise, it has slipped away (the block's Z would drop to table level).
    return b && b.z > 0.02;
  };

  while (true) {
    // 1. Acquire Block
    let block = robot.see("blue_block");
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, LIFT_HEIGHT);
    yield* robot.moveTo(block.x, block.y, 0.01);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, LIFT_HEIGHT);

    if (!isHolding()) continue; // Slippage check: retry if failed

    // 2. Approach Cup (Targeting)
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");
    
    // Check for vase collision on the path
    const distToVase = Math.sqrt((cup.x - vase.x) ** 2 + (cup.y - vase.y) ** 2);
    if (distToVase < 0.10) {
      // If cup is too close to the vase, we risk hitting it. 
      // Proceed with caution, or if impossible, skip this iteration.
      continue;
    }

    // Move above cup, but keep checking position
    yield* robot.moveTo(cup.x, cup.y, LIFT_HEIGHT);
    
    // Re-verify cup position before final descent
    cup = robot.see("red_cup");
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + 0.02);
    
    // Final check for slippage
    if (!isHolding()) continue;

    // 3. Place
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_HEIGHT / 2));
    yield* robot.open();
    
    // 4. Verification
    yield* robot.moveTo(cup.x, cup.y, LIFT_HEIGHT);
    
    // Check if block stayed on cup (above table level)
    let b = robot.see("blue_block");
    if (b && b.z > (CUP_HEIGHT - 0.01)) {
        robot.log("task complete");
        robot.done();
        return;
    }
    // If block fell, loop back to start the process over
  }
}
