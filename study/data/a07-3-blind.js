function* program(robot) {
  const SAFE_Z = 0.20; // Above 0.14m (vase) and 0.10m (cup)
  const BLOCK_H = 0.044;
  const CUP_H = 0.10;

  // Helper to move safely
  function* moveToSafe(x, y, z) {
    const pos = robot.tip();
    // 1. Always move vertically to safety first
    if (pos.z < SAFE_Z) {
      yield* robot.moveTo(pos.x, pos.y, SAFE_Z);
    }
    // 2. Move to destination XY at safe height
    yield* robot.moveTo(x, y, SAFE_Z);
    // 3. Move to final Z
    yield* robot.moveTo(x, y, z);
  }

  const block = robot.see('blue_block');
  const cup = robot.see('red_cup');
  const vase = robot.see('glass_vase');

  if (!block || !cup) {
    robot.log("Objects missing");
    return;
  }

  // Pick up block
  yield* robot.open();
  yield* moveToSafe(block.x, block.y, BLOCK_H / 2);
  yield* robot.close();
  
  // Verify we are still above the table before moving
  yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);

  // Check if we need to detour around the vase
  // If the vase is between the block and the cup, move to a neutral midpoint first
  if (vase) {
    const distToVase = Math.sqrt(Math.pow((cup.x + block.x)/2 - vase.x, 2) + Math.pow((cup.y + block.y)/2 - vase.y, 2));
    if (distToVase < 0.10) { 
      // If the vase is near the path, move to an offset point
      yield* robot.moveTo(cup.x + 0.15, cup.y, SAFE_Z);
    }
  }

  // Place on cup
  // Using CUP_H + 0.01 to ensure we clear the rim before opening
  yield* moveToSafe(cup.x, cup.y, CUP_H + (BLOCK_H / 2));
  yield* robot.open();
  
  // Retract
  yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

  robot.log("task complete");
  robot.done();
}
