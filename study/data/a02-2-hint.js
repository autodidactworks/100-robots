function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.18;
  const GRIP_Z = 0.02;

  let holding = false;

  while (true) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let tip = robot.tip();

    // Verification: Are we holding the block?
    // If the tip is significantly above the table and we aren't at the block's known location,
    // we assume we are carrying it if the gripper is closed.
    // However, checking tip proximity to block is more reliable.
    let distToBlock = block ? Math.sqrt((tip.x - block.x)**2 + (tip.y - block.y)**2) : 99;
    
    if (!holding && block && distToBlock < 0.05) {
      yield* robot.close();
      holding = true;
    }

    if (!holding && block) {
      // Approach block
      yield* robot.open();
      yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
      yield* robot.moveTo(block.x, block.y, GRIP_Z);
      continue; // Loop will detect successful grab next iteration
    }

    if (holding) {
      // If cup moves, update target. 
      // Ensure we don't hit the vase (simple avoidance: always approach from high)
      if (!cup) continue; 
      
      let distToCup = Math.sqrt((tip.x - cup.x)**2 + (tip.y - cup.y)**2);
      
      if (distToCup > 0.02) {
        yield* robot.moveTo(tip.x, tip.y, CLEARANCE_Z);
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
      } else {
        // Precise drop
        yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE / 2);
        yield* robot.open();
        holding = false;
        
        // Confirm task
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
        robot.log("task complete");
        robot.done();
        return;
      }
    }
  }
}
