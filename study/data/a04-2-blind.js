function* program(robot) {
  const CLEARANCE = 0.16; // Safely above vase (14cm) and cup (10cm)
  
  // Helper to move with obstacle avoidance
  function* safeMove(target) {
    const current = robot.tip();
    const vase = robot.see("glass_vase");
    
    // If the path between current and target passes too close to the vase, 
    // arch the movement to avoid collision.
    const distToVase = Math.hypot(target.x - vase.x, target.y - vase.y);
    if (distToVase < 0.15) {
      // Move to a safe intermediate point that keeps distance from vase
      const intermediateX = target.x + (target.x - vase.x) * 0.5;
      const intermediateY = target.y + (target.y - vase.y) * 0.5;
      yield* robot.moveTo(intermediateX, intermediateY, CLEARANCE);
    }
    
    yield* robot.moveTo(target.x, target.y, CLEARANCE);
    yield* robot.moveTo(target.x, target.y, target.z);
  }

  const block = robot.see("blue_block");
  const cup = robot.see("red_cup");

  if (!block || !cup) {
    robot.log("Missing objects");
    return;
  }

  // Pick up block
  yield* robot.open();
  yield* safeMove({x: block.x, y: block.y, z: 0.02});
  yield* robot.close();
  
  // Lift block to clearance
  yield* robot.moveTo(block.x, block.y, CLEARANCE);

  // Move to cup and place
  // Cup is 0.10m tall. Place block slightly above to avoid impact.
  yield* safeMove({x: cup.x, y: cup.y, z: 0.10 + 0.022});
  yield* robot.open();
  
  // Retract
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
  
  robot.log("task complete");
  robot.done();
}
