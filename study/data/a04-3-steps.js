function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE = 0.16;

  // Helper to check if block is actually moving with the gripper
  function* getBlockPos() {
    return robot.see("blue_block");
  }

  // Pick up block
  let block = robot.see("blue_block");
  yield* robot.moveTo(block.x, block.y, CLEARANCE);
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, 0.02);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, CLEARANCE);

  // Check if we are still holding the block
  let heldPos = robot.tip();
  let currentBlock = robot.see("blue_block");
  // If the block is not at the tip location, it slipped
  if (Math.hypot(heldPos.x - currentBlock.x, heldPos.y - currentBlock.y) > 0.03) {
    return; // Failure, abort
  }

  // Navigate to cup with collision avoidance
  // We use intermediate waypoints to avoid the vase
  let cup = robot.see("red_cup");
  let vase = robot.see("glass_vase");
  
  // If the path from current to cup is obstructed by vase, move via a safe point
  // Simple heuristic: check if vase is near the line segment
  let midX = (heldPos.x + cup.x) / 2;
  let midY = (heldPos.y + cup.y) / 2;
  if (Math.hypot(vase.x - midX, vase.y - midY) < 0.12) {
    // Veer away from the vase
    let safeX = (heldPos.x + cup.x) / 2 + (vase.y - cup.y) * 0.5;
    let safeY = (heldPos.y + cup.y) / 2 - (vase.x - cup.x) * 0.5;
    yield* robot.moveTo(safeX, safeY, CLEARANCE);
  }

  // Move to cup position, re-verifying cup location just before landing
  cup = robot.see("red_cup");
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  
  // Final verification: is the block above the cup?
  let finalBlock = robot.see("blue_block");
  let finalCup = robot.see("red_cup");
  
  if (Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y) < 0.04) {
    yield* robot.open();
    yield* robot.moveTo(finalCup.x, finalCup.y, CLEARANCE);
    robot.log("task complete");
    robot.done();
  }
}
