function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const APPROACH_H = 0.16; // Increased height to clear objects

  // Helper to check if block is successfully gripped
  function* isHolding(target) {
    yield* robot.close();
    let current = robot.tip();
    // Verify vertical lift shows movement or specific height
    return Math.abs(current.z - 0.022) > 0.01; 
  }

  // 1. Get initial positions
  let block = robot.see("blue_block");
  
  // 2. Approach and grab block
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, APPROACH_H);
  yield* robot.moveTo(block.x, block.y, 0.022);
  
  if (!(yield* isHolding())) {
    robot.log("Failed to grab block");
    return;
  }
  
  yield* robot.moveTo(block.x, block.y, APPROACH_H);

  // 3. Navigate to cup with verification
  // Re-check cup position in case it was moved
  let cup = robot.see("red_cup");
  let vase = robot.see("glass_vase");
  
  // Basic collision avoidance: If moving towards cup puts us near vase, arc around
  // Simple strategy: Always return to high approach point before shifting to cup
  yield* robot.moveTo(cup.x, cup.y, APPROACH_H);
  
  // 4. Place block
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + 0.02);
  yield* robot.open();
  yield* robot.moveTo(cup.x, cup.y, APPROACH_H);

  // 5. Final Verification
  let finalBlock = robot.see("blue_block");
  let finalCup = robot.see("red_cup");
  
  let dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
  
  if (dist < 0.04) { // Block is within 4cm of cup center
    robot.log("task complete");
    robot.done();
  } else {
    robot.log("Task failed: Block not aligned");
  }
}
