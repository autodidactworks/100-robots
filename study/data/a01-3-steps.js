function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.18;

  // Helper to ensure the block is actually picked up
  function* safePick(block) {
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, SAFE_Z);
    yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
    yield* robot.close();
    
    // Check if we are holding it (if tip z is slightly higher than z=0)
    let tip = robot.tip();
    return tip.z > 0.03;
  }

  // 1. Locate and pick the block with retry logic
  let block;
  let success = false;
  for (let i = 0; i < 3; i++) {
    block = robot.see("blue_block");
    if (yield* safePick(block)) {
      success = true;
      break;
    }
    yield* robot.moveTo(0.4, 0, SAFE_Z); // Reset position
  }

  if (!success) return;

  // 2. Locate cup and move carefully
  let cup = robot.see("red_cup");
  if (!cup) return;

  // Move in a high arc to avoid knocking things
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  // 3. Precise placement
  // Re-check cup position in case it moved
  cup = robot.see("red_cup");
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  
  yield* robot.open();
  
  // 4. Retract and verify
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  // Final confirmation: Ensure block is roughly where the cup is
  let finalBlock = robot.see("blue_block");
  let finalCup = robot.see("red_cup");
  
  // A simple distance check (squared distance < 0.0025 roughly 5cm)
  let dx = finalBlock.x - finalCup.x;
  let dy = finalBlock.y - finalCup.y;
  if (dx * dx + dy * dy < 0.0025) {
    robot.log("task complete");
    robot.done();
  }
}
