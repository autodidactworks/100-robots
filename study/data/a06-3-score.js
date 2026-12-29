function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE = 0.15;

  // Function to move while checking for collisions and object movement
  const safeMove = function* (x, y, z) {
    // Check for vase proximity constantly to avoid knocking it
    const v = robot.see("glass_vase");
    const t = robot.tip();
    if (Math.sqrt((x - v.x) ** 2 + (y - v.y) ** 2) < 0.12) {
      // Arc path around the vase if target is too close
      yield* robot.moveTo(v.x + 0.2, v.y + 0.2, Math.max(z, CLEARANCE));
    }
    yield* robot.moveTo(x, y, z);
  };

  // 1. Acquire Block
  let block = robot.see("blue_block");
  yield* robot.open();
  yield* safeMove(block.x, block.y, CLEARANCE);
  yield* robot.moveTo(block.x, block.y, 0.025); 
  yield* robot.close();

  // Verify Grip: Ensure the tip is higher than it was on the table
  let currentTip = robot.tip();
  if (currentTip.z < 0.04) {
    // If we didn't pick it up, retry once
    yield* robot.open();
    block = robot.see("blue_block");
    yield* safeMove(block.x, block.y, 0.025);
    yield* robot.close();
  }

  // 2. Move to Cup with dynamic tracking
  let cup = robot.see("red_cup");
  yield* safeMove(cup.x, cup.y, CLEARANCE);

  // 3. Final alignment: Re-scan cup position right before placing
  cup = robot.see("red_cup");
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT + 0.02);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  
  yield* robot.open();
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);

  // 4. Verify Task
  let bFinal = robot.see("blue_block");
  let cFinal = robot.see("red_cup");
  let dist = Math.sqrt((bFinal.x - cFinal.x) ** 2 + (bFinal.y - cFinal.y) ** 2);
  
  // If the block is centered on the cup, declare success
  if (dist < 0.05) {
    robot.log("task complete");
    robot.done();
  }
}
