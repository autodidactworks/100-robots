function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.08; // Buffer zone around vase
  const SAFE_Z = 0.16;      // Height to clear all obstacles

  function getDist(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  }

  function* moveSafe(targetX, targetY, targetZ) {
    const vase = robot.see("glass_vase");
    const current = robot.tip();
    
    // If the straight path between current and target passes too close to vase,
    // force an intermediate waypoint
    if (vase && getDist({x: targetX, y: targetY}, vase) < VASE_RADIUS) {
      // Calculate a waypoint 90 degrees offset from the vase-to-target vector
      const dx = targetX - vase.x;
      const dy = targetY - vase.y;
      const midX = targetX - (dy * 0.5);
      const midY = targetY + (dx * 0.5);
      
      yield* robot.moveTo(current.x, current.y, SAFE_Z);
      yield* robot.moveTo(midX, midY, SAFE_Z);
    }

    yield* robot.moveTo(targetX, targetY, SAFE_Z);
    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  // Initial check
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  
  if (!block || !cup) return;

  // 1. Pick up block
  yield* moveSafe(block.x, block.y, SAFE_Z);
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // 2. Re-verify cup position (in case it moved or for higher precision)
  cup = robot.see("red_cup");
  
  // 3. Move to cup and stack
  // We approach the top of the cup carefully
  yield* moveSafe(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  
  // Place
  yield* robot.open();
  
  // 4. Retreat
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  robot.log("task complete");
  robot.done();
}
