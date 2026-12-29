function* program(robot) {
  // Constants for geometry
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const GRIPPER_CLEARANCE = 0.05; // Extra height for travel
  const APPROACH_HEIGHT = 0.15;

  // Helper to safely move to avoid obstacles
  function* safeMove(target) {
    const current = robot.tip();
    // Move up to clearance height first to avoid knocking things over
    yield* robot.moveTo(current.x, current.y, APPROACH_HEIGHT);
    yield* robot.moveTo(target.x, target.y, APPROACH_HEIGHT);
    yield* robot.moveTo(target.x, target.y, target.z);
  }

  // 1. Locate objects
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  let vase = robot.see("glass_vase");

  if (!block || !cup || !vase) {
    robot.log("Objects not found");
    return;
  }

  // 2. Pick up the blue block
  yield* robot.open();
  yield* safeMove({ x: block.x, y: block.y, z: BLOCK_HEIGHT / 2 });
  yield* robot.close();
  
  // Lift block clear of table
  yield* robot.moveTo(block.x, block.y, APPROACH_HEIGHT);

  // 3. Move block above the cup
  // Using cup center + height/2 to place on top
  const dropX = cup.x;
  const dropY = cup.y;
  const dropZ = CUP_HEIGHT + (BLOCK_HEIGHT / 2);

  // Path check: move to a safe intermediate point if vase is in the way
  // Since we are at APPROACH_HEIGHT, we avoid the vase (14cm tall vs 15cm height)
  yield* robot.moveTo(dropX, dropY, APPROACH_HEIGHT);
  
  // 4. Place the block
  yield* robot.moveTo(dropX, dropY, dropZ);
  yield* robot.open();

  // 5. Retract
  yield* robot.moveTo(dropX, dropY, APPROACH_HEIGHT);
  
  robot.log("task complete");
  robot.done();
}
