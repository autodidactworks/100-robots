function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.16;

  function* moveSafe(x, y, z) {
    const tip = robot.tip();
    // Move up first to clear obstacles
    if (tip.z < HOVER_Z) yield* robot.moveTo(tip.x, tip.y, HOVER_Z);
    // Intermediate check: is the path blocked by the vase?
    const vase = robot.see('glass_vase');
    if (vase && Math.abs(y - vase.y) < 0.06 && ((tip.x < vase.x && x > vase.x) || (tip.x > vase.x && x < vase.x))) {
        yield* robot.moveTo(tip.x, y, HOVER_Z + 0.1); // Arch over vase
    }
    yield* robot.moveTo(x, y, HOVER_Z);
    yield* robot.moveTo(x, y, z);
  }

  // 1. Pick up block
  let block = robot.see('blue_block');
  yield* robot.open();
  yield* moveSafe(block.x, block.y, BLOCK_HEIGHT / 2);
  yield* robot.close();

  // Verify pick-up: check if block moved with gripper
  let blockCheck = robot.see('blue_block');
  if (Math.abs(blockCheck.z - (BLOCK_HEIGHT / 2)) > 0.02) {
    robot.log("Failed to grasp block");
    return;
  }

  // 2. Move to cup with dynamic position update
  let cup = robot.see('red_cup');
  yield* moveSafe(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT);

  // Re-check cup position in case it was nudged
  cup = robot.see('red_cup');
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  
  yield* robot.open();
  yield* robot.moveTo(cup.x, cup.y, HOVER_Z);

  // 3. Final Verification
  let finalBlock = robot.see('blue_block');
  let finalCup = robot.see('red_cup');
  let dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));

  if (dist < 0.05 && finalBlock.z > CUP_HEIGHT) {
    robot.log("task complete");
    robot.done();
  } else {
    robot.log("Stacking failed, retry or exit");
  }
}
