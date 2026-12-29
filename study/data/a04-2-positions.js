function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_HEIGHT = 0.14;
  const CLEARANCE_Z = 0.18; // Higher than vase

  // Robust polling function to get current object position
  function getPos(name) {
    for (let i = 0; i < 5; i++) {
      const pos = robot.see(name);
      if (pos) return pos;
    }
    return null;
  }

  // Move via a safe high arc
  function* moveToSafe(target) {
    const current = robot.tip();
    if (current.z < CLEARANCE_Z) {
      yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
    }
    yield* robot.moveTo(target.x, target.y, CLEARANCE_Z);
    yield* robot.moveTo(target.x, target.y, target.z);
  }

  // 1. Acquire Block
  let block = getPos("blue_block");
  yield* robot.open();
  yield* moveToSafe({ x: block.x, y: block.y, z: BLOCK_SIZE / 2 });
  yield* robot.close();

  // 2. Verify Lift
  yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE_Z);
  let held = getPos("blue_block");
  if (!held || held.z < 0.10) {
    robot.log("Failed to pick up block");
    return;
  }

  // 3. Move to Cup (polling cup position as it might move)
  let cup = getPos("red_cup");
  yield* moveToSafe({ x: cup.x, y: cup.y, z: CLEARANCE_Z });
  
  // Update cup position and place
  cup = getPos("red_cup");
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
  yield* robot.open();
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

  // 4. Final verification
  let finalBlock = getPos("blue_block");
  let finalCup = getPos("red_cup");
  const dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
  
  if (dist < 0.04 && finalBlock.z >= CUP_HEIGHT) {
    robot.log("task complete");
    robot.done();
  } else {
    robot.log("Verification failed: block not on cup");
  }
}
