function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const CLEARANCE = 0.18; // Height to clear cup and vase
  const GRIP_Z = 0.02; // Lower to ensure good grip

  // Verify successful grab
  function* verifyGrip() {
    yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE);
    const pos = robot.tip();
    // If the block is not at the gripper height, it slipped
    if (pos.z < CLEARANCE - 0.01) return false;
    return true;
  }

  // Loop until successful
  let attempt = 0;
  while (attempt < 5) {
    const block = robot.see('blue_block');
    const cup = robot.see('red_cup');
    
    if (!block || !cup) {
      yield* robot.open();
      attempt++;
      continue;
    }

    // Move to block
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, CLEARANCE);
    yield* robot.moveTo(block.x, block.y, GRIP_Z);
    yield* robot.close();

    // Check if we actually caught it
    if (!(yield* verifyGrip())) continue;

    // Refresh cup position because it might have moved
    const targetCup = robot.see('red_cup');
    if (!targetCup) continue;

    // Collision avoidance: Move to a waypoint to avoid vase
    const vase = robot.see('glass_vase');
    if (vase) {
      // If vase is between current and cup, deviate
      const midX = (robot.tip().x + targetCup.x) / 2;
      const midY = (robot.tip().y + targetCup.y) / 2;
      const dist = Math.sqrt((midX - vase.x)**2 + (midY - vase.y)**2);
      if (dist < 0.15) {
        yield* robot.moveTo(targetCup.x, robot.tip().y, CLEARANCE);
      }
    }

    // Approach and place
    yield* robot.moveTo(targetCup.x, targetCup.y, CLEARANCE);
    yield* robot.moveTo(targetCup.x, targetCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
    yield* robot.open();
    
    // Retreat
    yield* robot.moveTo(targetCup.x, targetCup.y, CLEARANCE);

    // Verify task state
    const finalBlock = robot.see('blue_block');
    const finalCup = robot.see('red_cup');
    
    // Logic check: block should be roughly at cup position and at correct height
    const dx = Math.abs(finalBlock.x - finalCup.x);
    const dy = Math.abs(finalBlock.y - finalCup.y);
    const dz = Math.abs(finalBlock.z - (CUP_HEIGHT + BLOCK_HEIGHT/2));

    if (dx < 0.05 && dy < 0.05 && dz < 0.03) {
      robot.log("task complete");
      robot.done();
      return;
    }
    attempt++;
  }
}
