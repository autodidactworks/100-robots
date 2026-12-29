function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.08; // Buffer around vase
  const SAFE_Z = 0.18;

  function getDist(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  }

  // Calculate a safe waypoint if the vase is between start and end
  function* getSafePath(target) {
    let vase = robot.see("glass_vase");
    let current = robot.tip();
    
    // Check if the straight line passes too close to the vase
    const distToVase = Math.abs((vase.y - current.y) * target.x - (vase.x - current.x) * target.y + vase.x * current.y - vase.y * current.x) / getDist(current, target);
    
    if (distToVase < VASE_RADIUS) {
      // Divert: move to a point perpendicular to the line
      let midX = (current.x + target.x) / 2 + (vase.y - current.y) * 0.5;
      let midY = (current.y + target.y) / 2 - (vase.x - current.x) * 0.5;
      yield* robot.moveTo(midX, midY, SAFE_Z);
    }
    yield* robot.moveTo(target.x, target.y, SAFE_Z);
  }

  // 1. Approach and Grip
  let block = robot.see("blue_block");
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, SAFE_Z);
  yield* robot.moveTo(block.x, block.y, 0.01);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // 2. Move to Cup with collision avoidance
  let cup = robot.see("red_cup");
  yield* getSafePath(cup);

  // 3. Final placement
  // Re-verify cup position for precision
  cup = robot.see("red_cup");
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.02);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  yield* robot.open();
  
  // 4. Retract
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  robot.log("task complete");
  robot.done();
}
