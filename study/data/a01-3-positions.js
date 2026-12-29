function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE = 0.15;

  // Function to move while avoiding the vase
  function* moveToAvoidingVase(targetX, targetY, targetZ) {
    const vase = robot.see("glass_vase");
    const current = robot.tip();
    
    // Check if the straight path intersects the vase (approximate radius 0.06m)
    // If we are close to the vase line, add a midpoint arc
    const distToVase = Math.abs((targetX - current.x) * (vase.y - current.y) - (targetY - current.y) * (vase.x - current.x)) / 
                       Math.sqrt(Math.pow(targetX - current.x, 2) + Math.pow(targetY - current.y, 2));
    
    if (distToVase < 0.12) {
      // Arc around the vase by moving to a point perpendicular to the vase-line
      let arcX = (current.x + targetX) / 2 + (vase.y > 0 ? -0.15 : 0.15);
      let arcY = (current.y + targetY) / 2 + (vase.x > 0 ? 0.15 : -0.15);
      yield* robot.moveTo(arcX, arcY, CLEARANCE);
    }
    
    yield* robot.moveTo(targetX, targetY, CLEARANCE);
    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  // 1. Approach and Pick
  let block = robot.see("blue_block");
  yield* robot.open();
  yield* moveToAvoidingVase(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, CLEARANCE);

  // 2. Move to Cup
  // Re-check cup position in case it moved
  let cup = robot.see("red_cup");
  yield* moveToAvoidingVase(cup.x, cup.y, CLEARANCE);
  
  // 3. Precise stack
  // Place on top of the cup (Cup height + half block height)
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  yield* robot.open();
  
  // 4. Clear
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);

  robot.log("task complete");
  robot.done();
}
