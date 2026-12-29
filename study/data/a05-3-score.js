function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE = 0.18; // Above vase (0.14) + margin

  // Helper: Poll for object with validation
  const getPos = (name) => robot.see(name);

  // 1. Pick up loop (Retries if slipping occurs)
  let gripped = false;
  while (!gripped) {
    let block = getPos("blue_block");
    if (!block) continue;
    
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, CLEARANCE);
    yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    
    // Verify block is actually gripped (tip should be at block height)
    let tip = robot.tip();
    if (Math.abs(tip.z - (BLOCK_SIZE / 2)) < 0.01) {
      gripped = true;
    }
  }

  // 2. Lift block
  yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE);

  // 3. Move and adjust to cup (Dynamic tracking)
  // We approach from high up to avoid hitting the vase if the cup/vase relative positions shifted
  let placed = false;
  let attempts = 0;
  while (!placed && attempts < 5) {
    let cup = getPos("red_cup");
    if (!cup) break;

    // Move to clearance above target
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
    
    // Check if we are still holding the block
    let tip = robot.tip();
    // If gripper is too wide, we dropped the block
    // Assuming robot.close() sets a gripper width internal; checking tip height again
    if (Math.abs(tip.z - CLEARANCE) > 0.01) {
      // Re-run pick up sequence if dropped
      yield* robot.open();
      gripped = false;
      break; 
    }

    // Descent and place
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
    yield* robot.open();
    
    // Check success: block should be at cup location (approx)
    let block = getPos("blue_block");
    if (block && Math.abs(block.x - cup.x) < 0.03 && Math.abs(block.y - cup.y) < 0.03) {
      placed = true;
    } else {
      // Failed to place or didn't land, retry
      yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
      attempts++;
    }
  }

  if (placed) {
    robot.log("task complete");
    robot.done();
  }
}
