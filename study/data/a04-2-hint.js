function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE_Z = 0.16; // Safely above the 14cm vase

  // Robustness loop: Retry the task if the block is dropped or objects move
  let attempt = 0;
  while (attempt < 5) {
    let blueBlock = robot.see("blue_block");
    let redCup = robot.see("red_cup");
    
    if (!blueBlock || !redCup) {
      yield* robot.moveTo(0.4, 0, CLEARANCE_Z);
      continue;
    }

    // 1. Pick up the blue block
    yield* robot.moveTo(blueBlock.x, blueBlock.y, CLEARANCE_Z);
    yield* robot.open();
    yield* robot.moveTo(blueBlock.x, blueBlock.y, 0.02);
    yield* robot.close();
    
    // Verify grasp: if gripper is too wide, we dropped it
    let tip = robot.tip();
    // Check if block is still there by looking again
    blueBlock = robot.see("blue_block");
    if (blueBlock && Math.abs(blueBlock.x - tip.x) > 0.05) {
      yield* robot.open();
      attempt++;
      continue;
    }

    yield* robot.moveTo(tip.x, tip.y, CLEARANCE_Z);

    // 2. Approach cup (re-scan to account for movement)
    redCup = robot.see("red_cup");
    if (!redCup) continue;
    
    yield* robot.moveTo(redCup.x, redCup.y, CLEARANCE_Z);
    
    // 3. Final Placement
    // Re-verify positions one last time before descent
    let currentCup = robot.see("red_cup");
    if (!currentCup) continue;

    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + (BLOCK_HEIGHT / 2));
    yield* robot.open();
    
    // 4. Verification
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE_Z);
    
    // Check if the block is roughly on the cup (within tolerance)
    let finalBlock = robot.see("blue_block");
    if (finalBlock && Math.abs(finalBlock.x - currentCup.x) < 0.03 && Math.abs(finalBlock.y - currentCup.y) < 0.03) {
      robot.log("task complete");
      robot.done();
      return;
    }
    
    attempt++;
  }
}
