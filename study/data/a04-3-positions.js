function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.18;

  function* moveToSafe(x, y, z) {
    const curr = robot.tip();
    // Always move to clearance height first to avoid obstacles
    if (curr.z < CLEARANCE_Z) yield* robot.moveTo(curr.x, curr.y, CLEARANCE_Z);
    yield* robot.moveTo(x, y, CLEARANCE_Z);
    yield* robot.moveTo(x, y, z);
  }

  // Pick up loop
  let block = robot.see("blue_block");
  while (block && block.z < 0.1) { // While on table
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE_Z);
    block = robot.see("blue_block");
    if (block && block.z > 0.1) break; // Successfully lifted
  }

  // If we have the block, move to cup
  if (block && block.z > 0.1) {
    let cup = robot.see("red_cup");
    // Move close to the cup's vicinity
    yield* moveToSafe(cup.x, cup.y, CLEARANCE_Z);
    
    // Refresh cup position one last time before descent
    cup = robot.see("red_cup");
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
  }

  // Verification
  let finalBlock = robot.see("blue_block");
  let finalCup = robot.see("red_cup");
  const dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
  
  if (dist < 0.045 && finalBlock.z >= CUP_HEIGHT) {
    robot.log("task complete");
    robot.done();
  } else {
    robot.log("Task failed, block not stacked");
  }
}
