function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const HOVER_Z = 0.20;

  // 1. Pick up the block
  let block = robot.see('blue_block');
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, HOVER_Z);
  yield* robot.moveTo(block.x, block.y, BLOCK_HEIGHT / 2);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, HOVER_Z);

  // 2. Approach cup with collision avoidance
  // Calculate a midpoint that curves away from the vase
  let cup = robot.see('red_cup');
  let vase = robot.see('glass_vase');
  
  // If the vase is between the current pos and the cup, steer around it
  if (vase) {
    const distToVase = Math.sqrt(Math.pow(vase.x - cup.x, 2) + Math.pow(vase.y - cup.y, 2));
    if (distToVase < 0.25) {
      // Move to a safe waypoint perpendicular to the vase-cup line
      let offX = (vase.y - cup.y) * 0.5;
      let offY = (cup.x - vase.x) * 0.5;
      yield* robot.moveTo(cup.x + offX, cup.y + offY, HOVER_Z);
    }
  }

  // 3. Final placement loop (dynamic update)
  // Re-read cup position immediately before dropping
  cup = robot.see('red_cup');
  yield* robot.moveTo(cup.x, cup.y, HOVER_Z);
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  
  // Re-verify position one last time
  cup = robot.see('red_cup');
  yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
  
  yield* robot.open();
  yield* robot.moveTo(cup.x, cup.y, HOVER_Z);

  // 4. Final verification
  let finalBlock = robot.see('blue_block');
  let finalCup = robot.see('red_cup');
  const dist = Math.sqrt(Math.pow(finalBlock.x - finalCup.x, 2) + Math.pow(finalBlock.y - finalCup.y, 2));
  
  if (dist < 0.03) {
    robot.log("task complete");
    robot.done();
  }
}
