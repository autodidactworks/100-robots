function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.16; // Increased clearance to clear vase (14cm) and cup (10cm)
  const VASE_RADIUS = 0.052 / 2 + 0.06; // Radius + gripper margin
  const CUP_RADIUS = 0.062 / 2 + 0.03;

  // Obstacle avoidance: path arc if too close to vase
  function* safeMove(targetX, targetY, targetZ) {
    let current = robot.tip();
    let vase = robot.see("glass_vase");
    
    // Check if straight line hits the vase area
    let dx = targetX - current.x;
    let dy = targetY - current.y;
    let dist = Math.sqrt(dx * dx + dy * dy);
    
    // If moving near the vase, go up to clearance first
    if (current.z < SAFE_Z) yield* robot.moveTo(current.x, current.y, SAFE_Z);
    
    // Check for intermediate point to avoid vase
    let midX = (current.x + targetX) / 2;
    let midY = (current.y + targetY) / 2;
    let distToVase = Math.sqrt(Math.pow(midX - vase.x, 2) + Math.pow(midY - vase.y, 2));
    
    if (distToVase < VASE_RADIUS + 0.05) {
      // Offset from vase if too close
      let ox = midX - vase.x;
      let oy = midY - vase.y;
      yield* robot.moveTo(vase.x + (ox > 0 ? 0.2 : -0.2), vase.y + (oy > 0 ? 0.2 : -0.2), SAFE_Z);
    }
    
    yield* robot.moveTo(targetX, targetY, SAFE_Z);
    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  // Pick up block
  let block = robot.see("blue_block");
  yield* robot.open();
  yield* safeMove(block.x, block.y, SAFE_Z);
  yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // Re-verify cup position just before placing to account for movement
  let cup = robot.see("red_cup");
  yield* safeMove(cup.x, cup.y, SAFE_Z);

  // Lower carefully
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE / 2);
  
  yield* robot.open();
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  robot.log("task complete");
  robot.done();
}
