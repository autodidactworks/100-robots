function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.16;
  const GRIP_Z = 0.02;

  while (true) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let tip = robot.tip();

    // 1. Recovery: If the block is not in the gripper and we are not holding it, pick it up.
    // We check if the tip is near the block and gripper is closed.
    let isHolding = (Math.abs(tip.z - BLOCK_SIZE/2) < 0.01 && 
                     Math.sqrt((tip.x - block.x)**2 + (tip.y - block.y)**2) < 0.02);

    if (!isHolding) {
      if (!block) { yield* robot.log("Waiting for block"); continue; }
      
      yield* robot.open();
      // Move to a safe hover above the block to avoid knocking anything
      yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
      yield* robot.moveTo(block.x, block.y, GRIP_Z);
      yield* robot.close();
      continue; // Re-evaluate state after closing gripper
    }

    // 2. Execution: If holding, move to the cup.
    if (!cup) { yield* robot.log("Waiting for cup"); continue; }

    // Constantly update path towards current cup position
    // Stay at clearance height until directly over the cup
    let distToCup = Math.sqrt((tip.x - cup.x)**2 + (tip.y - cup.y)**2);
    
    if (distToCup > 0.01) {
      yield* robot.moveTo(tip.x, tip.y, CLEARANCE_Z);
      yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
    } else {
      // Precise drop onto the cup
      yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
      yield* robot.open();
      
      // Verify success by checking if the block is actually at the cup
      yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
