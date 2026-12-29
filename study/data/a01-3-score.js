function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.16; // Higher than vase (0.14) and cup (0.10)

  // Logic to safely navigate to (x, y) without hitting the vase
  function* safeMove(x, y) {
    let current = robot.tip();
    // Always lift to clearance before moving horizontally
    if (current.z < CLEARANCE_Z) {
      yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
    }
    yield* robot.moveTo(x, y, CLEARANCE_Z);
  }

  // Attempt the task until verified
  for (let attempt = 0; attempt < 10; attempt++) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    if (!block || !cup) continue;

    // 1. Pick up block
    yield* safeMove(block.x, block.y);
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    
    // Verify grasp: Block should move with the arm
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
    let checkBlock = robot.see("blue_block");
    if (!checkBlock || checkBlock.z < 0.05) continue; 

    // 2. Move to current cup position
    cup = robot.see("red_cup");
    if (!cup) continue;
    yield* safeMove(cup.x, cup.y);

    // 3. Place
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.01);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

    // 4. Verify Success
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    if (finalBlock && finalCup) {
      let dx = Math.abs(finalBlock.x - finalCup.x);
      let dy = Math.abs(finalBlock.y - finalCup.y);
      // Check if block is centered on cup
      if (dx < 0.03 && dy < 0.03 && finalBlock.z > CUP_HEIGHT) {
        robot.log("task complete");
        robot.done();
        return;
      }
    }
  }
}
