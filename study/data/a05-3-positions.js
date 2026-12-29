function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_HEIGHT = 0.25; // Clear everything on the table

  for (let attempt = 0; attempt < 5; attempt++) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    if (!block || !cup) continue;

    // Pick up phase
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, CLEARANCE_HEIGHT);
    yield* robot.moveTo(block.x, block.y, block.z);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, CLEARANCE_HEIGHT);

    // Verify block is caught
    let tip = robot.tip();
    if (Math.hypot(tip.x - block.x, tip.y - block.y) > 0.05) continue;

    // Place phase
    cup = robot.see("red_cup");
    // Move to clearance over the cup
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_HEIGHT);
    // Lower carefully
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
    yield* robot.open();
    
    // Retract before checking
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_HEIGHT);
    
    // Final check
    let b = robot.see("blue_block");
    let c = robot.see("red_cup");
    let t = robot.tip();
    
    // Success conditions: Block is near cup, block is high up, robot isn't holding block
    let dist = Math.hypot(b.x - c.x, b.y - c.y);
    let holdingBlock = Math.hypot(t.x - b.x, t.y - b.y) < 0.05;
    
    if (dist < 0.04 && b.z >= (CUP_HEIGHT - 0.01) && !holdingBlock) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
