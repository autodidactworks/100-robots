function* program(robot) {
  // Constants
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const GRIP_Z = 0.022; // Height of block center
  const LIFT_Z = 0.15;
  const TOLERANCE = 0.02; // 2cm tolerance for checking positions

  // Helper: check if we actually have the block
  const hasBlock = () => {
    const tip = robot.tip();
    const b = robot.see("blue_block");
    const dist = Math.sqrt((tip.x - b.x)**2 + (tip.y - b.y)**2 + (tip.z - b.z)**2);
    return dist < 0.05;
  };

  // Helper: verify if the block is currently stacked on the cup
  const isStacked = () => {
    const b = robot.see("blue_block");
    const c = robot.see("red_cup");
    const dist = Math.sqrt((b.x - c.x)**2 + (b.y - c.y)**2);
    // Block center height should be roughly cup top + half block height
    const heightMatch = Math.abs(b.z - (CUP_HEIGHT + BLOCK_SIZE / 2)) < 0.02;
    return dist < 0.03 && heightMatch;
  };

  // Main loop to ensure robustness against slips and movement
  let attempts = 0;
  while (attempts < 5) {
    const b = robot.see("blue_block");
    const c = robot.see("red_cup");

    // 1. If we don't have the block, go get it
    if (!hasBlock()) {
      yield* robot.open();
      yield* robot.moveTo(b.x, b.y, LIFT_Z);
      yield* robot.moveTo(b.x, b.y, GRIP_Z);
      yield* robot.close();
      
      // Verification: did we actually catch it?
      if (!hasBlock()) {
        attempts++;
        continue;
      }
      yield* robot.moveTo(b.x, b.y, LIFT_Z);
    }

    // 2. Re-read cup position (it might have moved)
    const currentCup = robot.see("red_cup");
    
    // 3. Move to target
    yield* robot.moveTo(currentCup.x, currentCup.y, LIFT_Z);
    
    // 4. Place block
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_SIZE / 2);
    yield* robot.open();
    yield* robot.moveTo(currentCup.x, currentCup.y, LIFT_Z);

    // 5. Final validation
    if (isStacked()) {
      robot.log("task complete");
      robot.done();
      return;
    }
    
    attempts++;
  }
}
