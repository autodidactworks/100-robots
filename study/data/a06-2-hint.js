function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const APPROACH_Z = 0.15;
  const PLACE_Z = CUP_HEIGHT + (BLOCK_HEIGHT / 2) + 0.01; // Slightly above for release

  // Helper to get fresh coordinates to handle dynamic movement
  const getPos = (name) => robot.see(name);

  // Robust grip loop
  let held = false;
  while (!held) {
    let block = getPos("blue_block");
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, APPROACH_Z);
    yield* robot.moveTo(block.x, block.y, BLOCK_HEIGHT / 2);
    yield* robot.close();
    
    // Check if we actually have it
    let tip = robot.tip();
    let currentBlock = getPos("blue_block");
    // If the block is close to the tip, we assume success
    let dist = Math.sqrt((tip.x - currentBlock.x)**2 + (tip.y - currentBlock.y)**2);
    if (dist < 0.05) held = true;
  }

  // Lift
  yield* robot.moveTo(robot.tip().x, robot.tip().y, APPROACH_Z);

  // Placement loop to handle the cup moving
  let placed = false;
  let attempts = 0;
  while (!placed && attempts < 5) {
    let cup = getPos("red_cup");
    
    // Safety check: is the cup near the vase?
    let vase = getPos("glass_vase");
    let distToVase = Math.sqrt((cup.x - vase.x)**2 + (cup.y - vase.y)**2);
    
    if (distToVase < 0.12) {
      // If cup is too close to vase, abort to prevent accidents
      break; 
    }

    // Move to top of cup
    yield* robot.moveTo(cup.x, cup.y, APPROACH_Z);
    yield* robot.moveTo(cup.x, cup.y, PLACE_Z);
    
    // Verify cup hasn't moved away while we were descending
    let newCup = getPos("red_cup");
    let drift = Math.sqrt((cup.x - newCup.x)**2 + (cup.y - newCup.y)**2);
    
    if (drift < 0.03) {
      yield* robot.open();
      placed = true;
    } else {
      attempts++;
    }
  }

  // Retreat
  yield* robot.moveTo(robot.tip().x, robot.tip().y, APPROACH_Z);
  
  if (placed) {
    robot.log("task complete");
    robot.done();
  }
}
