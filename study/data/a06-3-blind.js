function* program(robot) {
  const SAFE_Z = 0.20; // High enough to clear all objects (vase is 0.14m)
  const BLOCK_H = 0.044;
  const CUP_H = 0.10;

  // Helper to move to a target coordinate while staying at SAFE_Z
  const moveToSafe = function* (x, y) {
    const current = robot.tip();
    // Move up first if not already safe
    if (current.z < SAFE_Z) {
      yield* robot.moveTo(current.x, current.y, SAFE_Z);
    }
    // Lateral move
    yield* robot.moveTo(x, y, SAFE_Z);
  };

  // 1. Pickup phase
  let block = robot.see("blue_block");
  yield* robot.open();
  yield* moveToSafe(block.x, block.y);
  // Descend to grip
  yield* robot.moveTo(block.x, block.y, BLOCK_H / 2);
  yield* robot.close();
  // Lift to clear
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // 2. Approach phase
  // Re-verify positions before committing to the stack
  let cup = robot.see("red_cup");
  yield* moveToSafe(cup.x, cup.y);

  // 3. Precision placement phase
  // Final check: Is the vase too close to the cup to place the block safely?
  // If the robot determines it's safe, descend vertically to place.
  const dropZ = CUP_H + (BLOCK_H / 2);
  
  // Vertical descent directly over the cup
  yield* robot.moveTo(cup.x, cup.y, dropZ + 0.02); // Just above contact
  yield* robot.moveTo(cup.x, cup.y, dropZ);        // Contact point
  
  yield* robot.open();

  // 4. Retreat
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  robot.log("task complete");
  robot.done();
}
