function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.16;

  // Function to move while actively avoiding the vase
  function* safeMove(targetX, targetY, targetZ) {
    const vase = robot.see('glass_vase');
    const tip = robot.tip();

    // If moving horizontally would cross through the vase, go up first
    if (vase && Math.abs(tip.z - HOVER_Z) > 0.02) {
      yield* robot.moveTo(tip.x, tip.y, HOVER_Z);
    }

    // Direct movement if no vase interference, otherwise arc
    if (vase && Math.abs(targetX - vase.x) < 0.12 && Math.abs(targetY - vase.y) < 0.12) {
      // Emergency arc: move to a safe intermediate waypoint
      yield* robot.moveTo(targetX, vase.y > 0 ? vase.y - 0.2 : vase.y + 0.2, HOVER_Z);
    }

    yield* robot.moveTo(targetX, targetY, targetZ);
  }

  while (true) {
    const block = robot.see('blue_block');
    const cup = robot.see('red_cup');
    if (!block || !cup) continue;

    const tip = robot.tip();
    // Check if block is held: if tip is high and block is at tip position
    const isHolding = Math.abs(tip.x - block.x) < 0.02 && Math.abs(tip.y - block.y) < 0.02 && tip.z > 0.08;

    if (!isHolding) {
      // Pick up block
      yield* robot.open();
      yield* safeMove(block.x, block.y, HOVER_Z);
      yield* robot.moveTo(block.x, block.y, 0.01); // Touch down
      yield* robot.close();
      yield* robot.moveTo(block.x, block.y, HOVER_Z);
      continue; // Re-evaluate after pickup
    } else {
      // We are holding the block, move to current cup position
      const currentCup = robot.see('red_cup');
      if (!currentCup) continue;

      // Move to stack
      yield* safeMove(currentCup.x, currentCup.y, HOVER_Z);
      yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + (BLOCK_HEIGHT / 2));
      
      // Verify block is still there before dropping
      if (!robot.see('blue_block')) {
        continue; // Block dropped, restart
      }

      yield* robot.open();
      yield* robot.moveTo(currentCup.x, currentCup.y, HOVER_Z);
      
      robot.log("task complete");
      robot.done();
      break;
    }
  }
}
