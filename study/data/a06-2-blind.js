function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.10; // Avoidance threshold

  // Helper to get fresh coordinates and avoid vase
  const getSafeIntermediate = (target) => {
    const vase = robot.see("glass_vase");
    const dist = Math.sqrt((target.x - vase.x) ** 2 + (target.y - vase.y) ** 2);
    // If target is too close to vase, move to an intermediate point 20cm away from vase
    if (dist < VASE_RADIUS + 0.1) {
      return { x: target.x + 0.15, y: target.y + 0.15 };
    }
    return target;
  };

  // 1. Initial Pickup
  let block = robot.see("blue_block");
  yield* robot.open();
  
  // Approach from above to avoid knocking items
  yield* robot.moveTo(block.x, block.y, 0.15);
  yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, 0.20); // Lift clear of table

  // 2. Transport to Cup
  // Update positions before final move
  let cup = robot.see("red_cup");
  let safeSpot = getSafeIntermediate(cup);
  
  // Move to a safe intermediate point first to avoid hitting vase
  yield* robot.moveTo(safeSpot.x, safeSpot.y, 0.20);
  
  // 3. Final Placement
  // Re-verify cup position for precision
  cup = robot.see("red_cup");
  yield* robot.moveTo(cup.x, cup.y, 0.20);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.02);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  
  yield* robot.open();
  
  // 4. Clear away
  yield* robot.moveTo(cup.x, cup.y, 0.20);
  
  robot.log("task complete");
  robot.done();
}
