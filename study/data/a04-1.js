function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const GRIP_HEIGHT = 0.03; // Slightly above table for block

  // Helper to move safely by lifting to a clearance height
  function* safeMove(x, y, z) {
    const current = robot.tip();
    if (current.z < 0.15) {
      yield* robot.moveTo(current.x, current.y, 0.15);
    }
    yield* robot.moveTo(x, y, 0.15);
    yield* robot.moveTo(x, y, z);
  }

  // 1. Locate objects
  const blueBlock = robot.see("blue_block");
  const redCup = robot.see("red_cup");
  const glassVase = robot.see("glass_vase");

  if (!blueBlock || !redCup) {
    robot.log("Objects not found");
    return;
  }

  // 2. Pick up the blue block
  // Move to block
  yield* safeMove(blueBlock.x, blueBlock.y, GRIP_HEIGHT);
  yield* robot.open();
  yield* robot.moveTo(blueBlock.x, blueBlock.y, 0.02);
  yield* robot.close();
  
  // Lift block
  yield* robot.moveTo(blueBlock.x, blueBlock.y, 0.15);

  // 3. Move to red cup
  // Check against vase: If cup is too close to vase, this might be risky, 
  // but straight line movement at 0.15 height clears the 14cm vase.
  const targetX = redCup.x;
  const targetY = redCup.y;

  yield* safeMove(targetX, targetY, CUP_HEIGHT + 0.08);

  // 4. Place block on top of cup
  yield* robot.moveTo(targetX, targetY, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  yield* robot.open();
  
  // 5. Retract and finish
  yield* robot.moveTo(targetX, targetY, 0.15);
  robot.log("task complete");
  robot.done();
}
