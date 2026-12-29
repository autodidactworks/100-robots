function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.026 + 0.04; // Vase radius + buffer
  const CLEARANCE_Z = 0.20; // Increased height to avoid knocking items

  function getDist(p1, p2) {
    return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
  }

  while (true) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    // Check if block is already on cup
    if (Math.abs(block.x - cup.x) < 0.03 && Math.abs(block.y - cup.y) < 0.03 && block.z > 0.08) {
      robot.log("task complete");
      robot.done();
      return;
    }

    // 1. Pick up block
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
    yield* robot.moveTo(block.x, block.y, 0.02);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

    // Verify hold
    let currentBlock = robot.see("blue_block");
    if (getDist(currentBlock, robot.tip()) > 0.05) continue; // Retry if dropped

    // 2. Path planning to avoid vase
    let target = {x: cup.x, y: cup.y};
    let start = robot.tip();
    
    // If vase is between us and cup, calculate a waypoint
    if (vase && getDist(vase, {x: (start.x + target.x)/2, y: (start.y + target.y)/2}) < 0.15) {
      // Calculate perpendicular vector to move around vase
      let dx = target.x - start.x;
      let dy = target.y - start.y;
      let midX = (start.x + target.x) / 2 + dy * 0.5;
      let midY = (start.y + target.y) / 2 - dx * 0.5;
      yield* robot.moveTo(midX, midY, CLEARANCE_Z);
    }

    // 3. Move to cup
    yield* robot.moveTo(target.x, target.y, CLEARANCE_Z);
    
    // Final check
    currentBlock = robot.see("blue_block");
    if (getDist(currentBlock, robot.tip()) > 0.05) continue;

    yield* robot.moveTo(target.x, target.y, CUP_HEIGHT + BLOCK_SIZE / 2);
    yield* robot.open();
    yield* robot.moveTo(target.x, target.y, CLEARANCE_Z);
  }
}
