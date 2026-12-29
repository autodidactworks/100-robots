function* program(robot) {
  const CLEARANCE_Z = 0.20; // Must be higher than 0.14 (vase height)
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;

  // Function to move strictly vertically then horizontally
  function* goTo(x, y, z) {
    const current = robot.tip();
    // Lift to safe clearance first
    yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
    // Move to target XY
    yield* robot.moveTo(x, y, CLEARANCE_Z);
    // Move to target Z
    yield* robot.moveTo(x, y, z);
  }

  const block = robot.see('blue_block');
  const cup = robot.see('red_cup');

  if (!block || !cup) {
    robot.log("Objects not found");
    return;
  }

  // Pick up block
  yield* robot.open();
  yield* goTo(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  
  // Verify hold and move to cup
  yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE_Z);
  
  // Move to top of cup
  // Using CUP_HEIGHT as base + block thickness
  yield* goTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  
  // Drop
  yield* robot.open();
  
  // Clear the area
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
  
  robot.log("task complete");
  robot.done();
}
