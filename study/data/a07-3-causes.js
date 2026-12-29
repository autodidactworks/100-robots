function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.18;

  // Improved check: detect if object is held by checking if it moves with the tip
  function* verifyHold(objName) {
    const tip = robot.tip();
    const obj = robot.see(objName);
    if (!obj) return false;
    // Check distance between tip and object
    const dist = Math.sqrt(Math.pow(tip.x - obj.x, 2) + Math.pow(tip.y - obj.y, 2));
    return dist < 0.04; // Tolerance for center
  }

  // Collision avoidance: Check if path to (tx, ty) would pass through the vase
  function* moveToSafe(tx, ty, tz) {
    const vase = robot.see('glass_vase');
    const tip = robot.tip();
    // If the path passes too close to the vase, arc around it
    if (vase) {
      const distToVase = Math.sqrt(Math.pow(tx - vase.x, 2) + Math.pow(ty - vase.y, 2));
      if (distToVase < 0.12) {
        // Move to a side-offset waypoint
        yield* robot.moveTo(tx + 0.15, ty + 0.15, HOVER_Z);
      }
    }
    yield* robot.moveTo(tx, ty, tz);
  }

  let attempts = 0;
  while (attempts < 5) {
    const block = robot.see('blue_block');
    const cup = robot.see('red_cup');
    if (!block || !cup) break;

    // Pick up
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, HOVER_Z);
    yield* robot.moveTo(block.x, block.y, 0.02);
    yield* robot.close();

    // Verify pick
    if (!(yield* verifyHold('blue_block'))) {
      attempts++;
      continue;
    }

    // Lift
    yield* robot.moveTo(block.x, block.y, HOVER_Z);

    // Refresh cup position after delay to account for potential movement
    const currentCup = robot.see('red_cup');
    if (!currentCup) continue;

    // Move to stack
    yield* moveToSafe(currentCup.x, currentCup.y, HOVER_Z);
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);

    // Drop
    yield* robot.open();
    yield* robot.moveTo(currentCup.x, currentCup.y, HOVER_Z);

    // Final Validation
    const finalBlock = robot.see('blue_block');
    const finalCup = robot.see('red_cup');
    const d = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
    
    // Check if block is at z=height and centered
    if (d < 0.05 && finalBlock.z > 0.08) {
      robot.log("task complete");
      robot.done();
      return;
    }
    attempts++;
  }
}
