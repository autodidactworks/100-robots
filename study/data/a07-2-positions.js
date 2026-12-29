function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.20;

  // Helper: Get fresh positions
  const getObs = () => ({
    block: robot.see('blue_block'),
    cup: robot.see('red_cup'),
    vase: robot.see('glass_vase')
  });

  // 1. Pick up the block
  let obs = getObs();
  yield* robot.open();
  yield* robot.moveTo(obs.block.x, obs.block.y, HOVER_Z);
  yield* robot.moveTo(obs.block.x, obs.block.y, BLOCK_HEIGHT / 2);
  yield* robot.close();
  yield* robot.moveTo(obs.block.x, obs.block.y, HOVER_Z);

  // 2. Approach cup with dynamic pathfinding
  // Move to a safe intermediate point to avoid the vase
  obs = getObs();
  let target = obs.cup;
  let approachX = target.x;
  let approachY = target.y;

  // If vase is between us and cup, nudge the approach path
  if (obs.vase) {
    const dx = obs.vase.x - obs.block.x;
    const dy = obs.vase.y - obs.block.y;
    // Simple obstacle avoidance: move to a safe arc if vase is close to path
    if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
      approachX += 0.15; 
    }
  }

  yield* robot.moveTo(approachX, approachY, HOVER_Z);
  
  // 3. Place on top of the cup
  obs = getObs();
  yield* robot.moveTo(obs.cup.x, obs.cup.y, HOVER_Z);
  yield* robot.moveTo(obs.cup.x, obs.cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  yield* robot.open();
  yield* robot.moveTo(obs.cup.x, obs.cup.y, HOVER_Z);

  // 4. Verify completion
  obs = getObs();
  const dist = Math.sqrt(Math.pow(obs.block.x - obs.cup.x, 2) + Math.pow(obs.block.y - obs.cup.y, 2));
  
  // If the block is centered over the cup (within 2cm tolerance), task is done
  if (dist < 0.02) {
    robot.log("task complete");
    robot.done();
  } else {
    robot.log("Task failed, retry or stop");
  }
}
