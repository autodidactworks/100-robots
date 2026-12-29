function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE = 0.18;

  function* safeMove(tx, ty, tz) {
    const vase = robot.see("glass_vase");
    const tip = robot.tip();
    // Simple arc to avoid the vase: if path is blocked, move via an intermediate waypoint
    if (vase && Math.abs(ty - vase.y) < 0.1 && Math.min(tip.x, tx) < vase.x && Math.max(tip.x, tx) > vase.x) {
      yield* robot.moveTo(tx, tip.y > vase.y ? vase.y + 0.15 : vase.y - 0.15, CLEARANCE);
    }
    yield* robot.moveTo(tip.x, tip.y, CLEARANCE);
    yield* robot.moveTo(tx, ty, CLEARANCE);
    yield* robot.moveTo(tx, ty, tz);
  }

  while (true) {
    let block = robot.see("blue_block");
    yield* safeMove(block.x, block.y, 0.02);
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, 0.01);
    yield* robot.close();
    
    // Verify grab: if z-pos of tip is at 0.01 but block is at table level, we missed
    let currentBlock = robot.see("blue_block");
    if (currentBlock && currentBlock.z > 0.03) break; // Successfully picked up
  }

  // Move to updated cup position
  let cup = robot.see("red_cup");
  yield* safeMove(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT);
  yield* robot.open();
  
  // Final check
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
  let finalBlock = robot.see("blue_block");
  let finalCup = robot.see("red_cup");
  
  const dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
  if (dist < 0.05) {
    robot.log("task complete");
    robot.done();
  } else {
    // If we failed, restart the logic loop
    return yield* program(robot);
  }
}
