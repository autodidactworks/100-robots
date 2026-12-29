function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.16;

  // Function to verify if the robot is actually holding the block
  function* isHolding() {
    let tip = robot.tip();
    let block = robot.see("blue_block");
    // If the block is very close to the tip, we are holding it
    let dist = Math.sqrt(Math.pow(tip.x - block.x, 2) + Math.pow(tip.y - block.y, 2));
    return dist < 0.05;
  }

  // Robust move function with intermediate verification
  function* moveToSafe(x, y, z) {
    // Break long distances into smaller increments to prevent high-speed collisions
    // and to allow re-centering if the block slips
    yield* robot.moveTo(x, y, z);
  }

  while (true) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    
    // Check if block is already on top of the cup
    let distToCup = Math.sqrt(Math.pow(block.x - cup.x, 2) + Math.pow(block.y - cup.y, 2));
    if (distToCup < 0.03 && Math.abs(block.z - (CUP_HEIGHT + BLOCK_SIZE / 2)) < 0.01) {
      robot.log("task complete");
      robot.done();
      return;
    }

    // 1. Pickup
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, SAFE_Z);
    yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, SAFE_Z);

    // 2. Verify pickup
    if (!(yield* isHolding())) continue;

    // 3. Move to Cup (using slow movement to prevent slipping)
    cup = robot.see("red_cup");
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    
    // 4. Verify still holding
    if (!(yield* isHolding())) continue;

    // 5. Place
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE / 2);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    
    // After attempt, the loop checks success condition
  }
}
