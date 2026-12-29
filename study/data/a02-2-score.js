function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_HEIGHT = 0.14;
  const SAFE_Z = 0.20; // Ensure we clear the vase (14cm) and objects

  // Helper to move while clearing obstacles
  function* moveSafe(target) {
    const current = robot.tip();
    // Move up to safe height first to avoid obstacles
    if (current.z < SAFE_Z) {
      yield* robot.moveTo(current.x, current.y, SAFE_Z);
    }
    // Move to XY then descend
    yield* robot.moveTo(target.x, target.y, SAFE_Z);
    yield* robot.moveTo(target.x, target.y, target.z);
  }

  let block = robot.see("blue_block");
  let cup = robot.see("red_cup");

  if (!block || !cup) return;

  // 1. Pick up block with verification loop
  let gripped = false;
  while (!gripped) {
    yield* robot.open();
    yield* moveSafe({ x: block.x, y: block.y, z: BLOCK_SIZE / 2 });
    yield* robot.close();
    
    // Check if the block is still near the tip (gripped)
    let tip = robot.tip();
    let b = robot.see("blue_block");
    // If block is within 5cm of tip, we have it
    if (b && Math.hypot(b.x - tip.x, b.y - tip.y, b.z - tip.z) < 0.05) {
      gripped = true;
    } else {
      yield* robot.open(); // Reset
      block = robot.see("blue_block"); // Refresh position
    }
  }

  // 2. Lift
  yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);

  // 3. Move to current cup position
  let targetCup = robot.see("red_cup");
  if (!targetCup) targetCup = cup; // fallback

  yield* moveSafe({ x: targetCup.x, y: targetCup.y, z: SAFE_Z });

  // 4. Final check: re-verify cup position one last time
  let finalCup = robot.see("red_cup");
  if (finalCup) {
    yield* robot.moveTo(finalCup.x, finalCup.y, SAFE_Z);
    yield* robot.moveTo(finalCup.x, finalCup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
  }

  yield* robot.open();
  
  // Retreat
  yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);

  robot.log("task complete");
  robot.done();
}
