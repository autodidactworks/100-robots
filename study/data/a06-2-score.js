function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const APPROACH_Z = 0.15;

  // Helper: Polls current position to handle moving objects
  const getPos = (name) => robot.see(name);

  // 1. Grab block with verification
  let block = getPos("blue_block");
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, APPROACH_Z);
  yield* robot.moveTo(block.x, block.y, 0.02);
  yield* robot.close();
  
  // Verify grip: If height is still near base, block likely slipped
  let tip = robot.tip();
  if (tip.z < 0.05) {
    yield* robot.open();
    yield* robot.moveTo(0.4, 0, 0.2); // Reset
    return; // Restart or fail gracefully
  }

  // 2. Lift and move to cup, polling cup position dynamically
  yield* robot.moveTo(tip.x, tip.y, APPROACH_Z);
  
  let cup = getPos("red_cup");
  let vase = getPos("glass_vase");

  // Collision avoidance check: if the path to cup is blocked by vase
  // We move to a neutral midpoint if the vase is between us and the cup
  let midX = (tip.x + cup.x) / 2;
  let midY = (tip.y + cup.y) / 2;
  let distToVase = Math.sqrt((midX - vase.x) ** 2 + (midY - vase.y) ** 2);
  if (distToVase < 0.12) {
      yield* robot.moveTo(midX + 0.15, midY + 0.15, APPROACH_Z);
  }

  // 3. Final alignment and placement
  cup = getPos("red_cup"); // Get latest cup position
  yield* robot.moveTo(cup.x, cup.y, APPROACH_Z);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT);
  yield* robot.open();
  
  // 4. Verify completion
  yield* robot.moveTo(cup.x, cup.y, APPROACH_Z);
  
  // Final safety check: if the block is no longer at the cup location, fail
  let finalBlock = getPos("blue_block");
  let finalCup = getPos("red_cup");
  if (Math.abs(finalBlock.x - finalCup.x) < 0.05 && Math.abs(finalBlock.y - finalCup.y) < 0.05) {
      robot.log("task complete");
      robot.done();
  }
}
