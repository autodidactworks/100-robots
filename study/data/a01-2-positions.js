function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RAD = 0.06; // Safety radius for vase
  const CLEARANCE = 0.15;

  function* moveToSafe(target) {
    // Check if path passes through vase
    let current = robot.tip();
    let vase = robot.see("glass_vase");
    
    // If the straight line to target gets too close to the vase, arc around it
    let distToVase = Math.sqrt(Math.pow(target.x - vase.x, 2) + Math.pow(target.y - vase.y, 2));
    if (distToVase < VASE_RAD + 0.05) {
      // Arc logic: move to a perpendicular offset before moving to target
      let midX = (current.x + target.x) / 2 + 0.1;
      let midY = (current.y + target.y) / 2 + 0.1;
      yield* robot.moveTo(midX, midY, CLEARANCE);
    }
    yield* robot.moveTo(target.x, target.y, CLEARANCE);
    yield* robot.moveTo(target.x, target.y, target.z);
  }

  // 1. Precise Pick
  let block = robot.see("blue_block");
  yield* moveToSafe({x: block.x, y: block.y, z: BLOCK_SIZE / 2});
  yield* robot.close();
  
  // Verify grip: If tip z is still low, we failed to pick up
  let tip = robot.tip();
  if (tip.z < 0.05) {
    yield* robot.open();
    return; 
  }

  // 2. Dynamic Place
  // Continuously update cup position until we are directly above it
  for (let i = 0; i < 5; i++) {
    let cup = robot.see("red_cup");
    if (!cup) break;
    
    // Move to safe height above current cup pos
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
    
    // Final descent
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE / 2);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
    
    // 3. Post-place verification
    let newBlock = robot.see("blue_block");
    let newCup = robot.see("red_cup");
    let dist = Math.sqrt(Math.pow(newBlock.x - newCup.x, 2) + Math.pow(newBlock.y - newCup.y, 2));
    
    if (dist < 0.04) {
      robot.log("task complete");
      robot.done();
      return;
    }
    // If failed, loop back to pick it up again
    block = robot.see("blue_block");
    yield* moveToSafe({x: block.x, y: block.y, z: BLOCK_SIZE / 2});
    yield* robot.close();
  }
}
