function* program(robot) {
  // Constants for geometry
  const BLOCK_HALF_SIZE = 0.022;
  const CUP_HEIGHT = 0.10;
  const BLOCK_HEIGHT = 0.044;
  const CLEARANCE = 0.16;

  // Verify successful grasp and placement
  function isClose(pos1, pos2, threshold = 0.05) {
    return Math.hypot(pos1.x - pos2.x, pos1.y - pos2.y) < threshold;
  }

  // Update position with local sensing to handle moved objects
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");

  // Move to the block
  yield* robot.moveTo(block.x, block.y, CLEARANCE);
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, BLOCK_HALF_SIZE);
  yield* robot.close();
  
  // Verify block is caught: lift slightly and check if tip Z is correct
  yield* robot.moveTo(block.x, block.y, CLEARANCE);
  let held = robot.tip();
  if (held.z < 0.10) {
    // If slip occurs, retry logic or abort
    return;
  }

  // Recalculate positions to avoid collisions
  cup = robot.see("red_cup");
  const vase = robot.see("glass_vase");

  // Path planning: Ensure the straight line to cup doesn't clip the vase
  // Move to a midpoint first if the path is obstructed
  let midX = (held.x + cup.x) / 2;
  let midY = (held.y + cup.y) / 2;
  
  // If the straight line between block and cup is near the vase, nudge path
  if (Math.hypot(vase.x - midX, vase.y - midY) < 0.10) {
    // Nudge the midpoint away from the vase
    midX += 0.15; 
    yield* robot.moveTo(midX, midY, CLEARANCE);
  }

  // Final move to stack
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT);
  yield* robot.open();
  
  // Verify task completion by sensing final positions
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
  let finalBlock = robot.see("blue_block");
  let finalCup = robot.see("red_cup");

  if (isClose(finalBlock, finalCup, 0.03)) {
    robot.log("task complete");
    robot.done();
  }
}
