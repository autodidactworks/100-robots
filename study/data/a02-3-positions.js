function* program(robot) {
  const CLEARANCE = 0.20;
  const CUP_HEIGHT = 0.10;
  const BLOCK_SIZE = 0.044;

  // Moves the arm to (x, y) at safe height then to (x, y, z)
  function* goTo(x, y, z) {
    const current = robot.tip();
    // Always move up to clearance first to avoid obstacles
    if (current.z < CLEARANCE) {
      yield* robot.moveTo(current.x, current.y, CLEARANCE);
    }
    yield* robot.moveTo(x, y, CLEARANCE);
    yield* robot.moveTo(x, y, z);
  }

  let attempts = 0;
  while (attempts < 5) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");

    // 1. Pickup
    yield* robot.open();
    yield* goTo(block.x, block.y, 0.015);
    yield* robot.close();

    // Verify pick
    let check = robot.tip();
    let b = robot.see("blue_block");
    if (Math.abs(check.x - b.x) > 0.05 || Math.abs(check.y - b.y) > 0.05) {
        attempts++; continue; 
    }

    // 2. Place
    // Re-poll cup position right before moving to it
    let targetCup = robot.see("red_cup");
    yield* goTo(targetCup.x, targetCup.y, CUP_HEIGHT + BLOCK_SIZE);
    yield* robot.open();
    
    // 3. Retreat to check
    yield* robot.moveTo(targetCup.x, targetCup.y, CLEARANCE);

    // Verify status
    let bFinal = robot.see("blue_block");
    let cFinal = robot.see("red_cup");
    let dist = Math.sqrt(Math.pow(bFinal.x - cFinal.x, 2) + Math.pow(bFinal.y - cFinal.y, 2));
    
    if (dist < 0.04 && bFinal.z > 0.08) {
      robot.log("task complete");
      robot.done();
      return;
    }
    attempts++;
  }
}
