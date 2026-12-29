function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_HEIGHT = 0.14;
  const SAFE_Z = 0.20; // Ensure we are clearly above the vase

  // Move to a safe height before lateral movement
  function* moveToSafe(x, y) {
    const current = robot.tip();
    if (current.z < SAFE_Z) {
      yield* robot.moveTo(current.x, current.y, SAFE_Z);
    }
    yield* robot.moveTo(x, y, SAFE_Z);
  }

  // Initial check
  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");
  let vase = robot.see("glass_vase");

  if (!block || !cup || !vase) {
    robot.log("Objects missing");
    return;
  }

  // Pick up block
  yield* robot.open();
  yield* moveToSafe(block.x, block.y);
  yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
  yield* robot.close();
  
  // Lift to safe travel height
  yield* robot.moveTo(block.x, block.y, SAFE_Z);

  // Update positions (as cup might have been bumped or block held)
  cup = robot.see("red_cup");
  if (!cup) return;

  // Move to top of cup
  yield* moveToSafe(cup.x, cup.y);
  
  // Lower carefully onto the cup
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  yield* robot.open();

  // Retract to safe height before finishing
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
  
  robot.log("task complete");
  robot.done();
}
