function* program(robot) {
  const BLOCK_H = 0.044;
  const CUP_H = 0.10;
  const CLEARANCE = 0.20; // High enough to clear the vase (14cm) and cup (10cm)
  const GRIP_Z = 0.01;    // Lower to ensure secure grip

  while (true) {
    const block = robot.see('blue_block');
    const cup = robot.see('red_cup');
    if (!block || !cup) continue;

    // 1. Approach and grasp
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, CLEARANCE);
    yield* robot.moveTo(block.x, block.y, GRIP_Z);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, CLEARANCE);

    // 2. Verify grasp: if the block isn't moving with the arm, it slipped
    let held = robot.see('blue_block');
    if (!held || held.z < 0.05) continue;

    // 3. Dynamic positioning: Re-check cup position right before moving to stack
    const currentCup = robot.see('red_cup');
    if (!currentCup) continue;

    // 4. Safe pathing: Move to a high clearance point above the cup to avoid the vase
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);

    // 5. Final placement
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_H + BLOCK_H / 2);
    yield* robot.open();
    
    // 6. Retreat
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);

    // 7. Final Validation: Ensure the block is actually on the cup
    const finalBlock = robot.see('blue_block');
    const finalCup = robot.see('red_cup');
    
    const isStacked = (
      Math.abs(finalBlock.x - finalCup.x) < 0.03 &&
      Math.abs(finalBlock.y - finalCup.y) < 0.03 &&
      Math.abs(finalBlock.z - (CUP_H + BLOCK_H / 2)) < 0.02
    );

    if (isStacked) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
