function* program(robot) {
  const BLOCK_H = 0.044;
  const CUP_H = 0.10;
  const SAFE_Z = 0.16; // Above vase and cup

  // Helper: Poll object to handle dynamic changes
  function getPos(name) { return robot.see(name); }

  // Helper: Verify grasp
  function* verifyGrasp() {
    yield* robot.moveTo(0.2, 0, SAFE_Z); // Lift to check
    let pos = robot.tip();
    // If the arm is carrying the block, the tip z should be around SAFE_Z
    // If it dropped, the block will be visible on the table
    let block = getPos("blue_block");
    return (block && block.z > 0.05) ? true : false;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    let block = getPos("blue_block");
    let cup = getPos("red_cup");
    let vase = getPos("glass_vase");

    if (!block || !cup) continue;

    // Avoid vase collision: if path is blocked, move via an offset
    let distToVase = Math.sqrt(Math.pow(block.x - vase.x, 2) + Math.pow(block.y - vase.y, 2));
    if (distToVase < 0.1) {
        yield* robot.moveTo(0.3, 0.3, SAFE_Z);
    }

    // Pick up
    yield* robot.moveTo(block.x, block.y, SAFE_Z);
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, BLOCK_H / 2);
    yield* robot.close();
    
    if (!(yield* verifyGrasp())) continue;

    // Re-check cup position as it might have moved
    cup = getPos("red_cup");
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    
    // Final precision drop
    yield* robot.moveTo(cup.x, cup.y, CUP_H + (BLOCK_H / 2));
    yield* robot.open();
    
    // Verification
    yield* robot.moveTo(0.3, 0, SAFE_Z);
    let finalBlock = getPos("blue_block");
    if (finalBlock && Math.abs(finalBlock.x - cup.x) < 0.03 && Math.abs(finalBlock.y - cup.y) < 0.03) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
