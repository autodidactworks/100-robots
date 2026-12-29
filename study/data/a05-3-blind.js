function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.22; // Above everything on the table

  // Function to move while avoiding the vase
  function* safePathMove(targetX, targetY) {
    const current = robot.tip();
    const vase = robot.see("glass_vase");
    
    // Check if the straight-line path is dangerous (simple heuristic: 
    // if the vase is roughly between current and target)
    if (vase && Math.abs(vase.y - ((current.y + targetY) / 2)) < 0.1) {
      // Move to a neutral "corner" first to bypass the vase
      yield* robot.moveTo(current.x, 0.3, SAFE_Z); 
      yield* robot.moveTo(targetX, 0.3, SAFE_Z);
    }
    
    yield* robot.moveTo(targetX, targetY, SAFE_Z);
  }

  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");

  if (!block || !cup) {
    robot.log("Objects missing");
    return;
  }

  // Pick up block
  yield* robot.open();
  yield* safePathMove(block.x, block.y);
  // Approach slightly above table to avoid hitting the block base
  yield* robot.moveTo(block.x, block.y, 0.01); 
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // Navigate to cup
  cup = robot.see("red_cup");
  if (!cup) return;

  yield* safePathMove(cup.x, cup.y);
  
  // Final positioning: slowly lower onto the cup
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE * 0.8));
  yield* robot.open();

  // Clear the area
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
  
  robot.log("task complete");
  robot.done();
}
