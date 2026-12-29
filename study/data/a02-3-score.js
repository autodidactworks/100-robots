function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.18; 

  // Helper to maintain strict Z-clearance for all movements
  function* safeMove(x, y, z) {
    const current = robot.tip();
    if (current.z < SAFE_Z) {
      yield* robot.moveTo(current.x, current.y, SAFE_Z);
    }
    yield* robot.moveTo(x, y, SAFE_Z);
    yield* robot.moveTo(x, y, z);
  }

  // Phase 1: Reliable Pickup
  let gripped = false;
  while (!gripped) {
    let block = robot.see("blue_block");
    if (!block) continue;
    
    yield* robot.open();
    yield* safeMove(block.x, block.y, 0.01);
    yield* robot.close();
    yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);
    
    // Verify: If the block is still at the tip's Z-height, we have it
    let b = robot.see("blue_block");
    if (b && b.z > 0.10) { 
      gripped = true;
    }
  }

  // Phase 2: Dynamic Place
  // Continuously track the cup until we are directly above it
  let placed = false;
  let attempts = 0;
  while (!placed && attempts < 5) {
    let cup = robot.see("red_cup");
    if (!cup) { attempts++; continue; }

    // Move to current cup position
    yield* safeMove(cup.x, cup.y, SAFE_Z);
    
    // Final check before dropping
    let currentCup = robot.see("red_cup");
    if (currentCup && Math.hypot(currentCup.x - cup.x, currentCup.y - cup.y) < 0.02) {
      yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_SIZE);
      yield* robot.open();
      placed = true;
    } else {
      attempts++;
    }
  }

  // Ensure we are clear before finishing
  yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);
  
  if (placed) {
    robot.log("task complete");
    robot.done();
  }
}
