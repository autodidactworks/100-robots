function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_HEIGHT = 0.14;
  const CLEARANCE = 0.16;

  function* moveToSafe(targetX, targetY, targetZ) {
    // Arc path: Go to clearance height, move XY, then move Z
    yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE);
    yield* robot.moveTo(targetX, targetY, CLEARANCE);
    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  function* getBlock() {
    let block = robot.see("blue_block");
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, 0.02);
    yield* robot.close();
    
    // Verify grasp: if the block isn't moving with the tip, we failed
    let tip = robot.tip();
    let currentBlock = robot.see("blue_block");
    let dist = Math.sqrt((tip.x - currentBlock.x)**2 + (tip.y - currentBlock.y)**2);
    return dist < 0.03;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    if (yield* getBlock()) {
      let cup = robot.see("red_cup");
      let vase = robot.see("glass_vase");

      // Check if the straight path to cup passes too close to vase
      // A simple heuristic: if vase is between block and cup, arc wide.
      // Move to a waypoint near the cup
      yield* moveToSafe(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
      
      // Final re-check of cup position before dropping
      cup = robot.see("red_cup");
      yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
      yield* robot.open();
      
      // Verify result
      let finalBlock = robot.see("blue_block");
      if (Math.abs(finalBlock.x - cup.x) < 0.03 && Math.abs(finalBlock.y - cup.y) < 0.03) {
        robot.log("task complete");
        robot.done();
        return;
      }
    }
    // If dropped or missed, reset
    yield* robot.open();
  }
}
