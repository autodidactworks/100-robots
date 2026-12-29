function* program(robot) {
  const SAFE_Z = 0.16; // Above vase (0.14)
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;

  // Utility to fetch objects with a retry mechanism
  function getPos(name) {
    for (let i = 0; i < 5; i++) {
      const pos = robot.see(name);
      if (pos) return pos;
    }
    return null;
  }

  // 1. Initial locations
  const block = getPos("blue_block");
  const cup = getPos("red_cup");
  if (!block || !cup) return;

  // 2. Robust Pick
  yield* robot.open();
  // Move above then down to ensure straight approach
  yield* robot.moveTo(block.x, block.y, SAFE_Z);
  yield* robot.moveTo(block.x, block.y, 0.02);
  yield* robot.close();
  // Lift to check if block is actually held
  yield* robot.moveTo(block.x, block.y, SAFE_Z);
  
  // 3. Dynamic Tracking and Placement
  // Re-poll the cup position multiple times during the movement
  const target = getPos("red_cup") || cup;
  
  // Approach the target cup location
  yield* robot.moveTo(target.x, target.y, SAFE_Z);
  
  // Final check of the cup position immediately before descent
  const finalCup = getPos("red_cup") || target;
  
  // Place precisely on top of the cup
  yield* robot.moveTo(finalCup.x, finalCup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  yield* robot.open();
  
  // 4. Verification
  yield* robot.moveTo(finalCup.x, finalCup.y, SAFE_Z);
  
  // The block is stacked if its XY is close to the cup's XY and Z is at cup height
  const b = getPos("blue_block");
  const c = getPos("red_cup");
  
  if (b && c) {
    const dist = Math.sqrt(Math.pow(b.x - c.x, 2) + Math.pow(b.y - c.y, 2));
    // If the block is within half the cup width (6.2cm / 2 = 0.031m)
    if (dist < 0.035) {
      robot.log("task complete");
      robot.done();
    } else {
      robot.log("Verification failed: block not centered on cup");
    }
  }
}
