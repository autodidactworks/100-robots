function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.052 / 2 + 0.05; // 5cm safety buffer
  const LIFT_Z = 0.20;

  const isSafe = (x, y) => {
    const v = robot.see("glass_vase");
    const dist = Math.sqrt((x - v.x) ** 2 + (y - v.y) ** 2);
    return dist > VASE_RADIUS;
  };

  const getPath = (tx, ty) => {
    // If straight line is blocked by vase, move via a safe waypoint
    if (!isSafe(tx, ty)) {
      const v = robot.see("glass_vase");
      // Pick a point 15cm away from vase center
      const angle = Math.atan2(ty - v.y, tx - v.x);
      return [v.x + Math.cos(angle) * 0.2, v.y + Math.sin(angle) * 0.2];
    }
    return [tx, ty];
  };

  // Main task loop
  let attempts = 0;
  while (attempts < 10) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");

    // 1. Pick up block safely
    yield* robot.open();
    let [wpX, wpY] = getPath(block.x, block.y);
    yield* robot.moveTo(wpX, wpY, LIFT_Z);
    yield* robot.moveTo(block.x, block.y, LIFT_Z);
    yield* robot.moveTo(block.x, block.y, 0.022); // Height of block center
    yield* robot.close();

    // Verify hold
    let tip = robot.tip();
    if (Math.abs(tip.z - 0.022) > 0.02) {
      attempts++; continue;
    }

    // 2. Move to cup safely
    yield* robot.moveTo(block.x, block.y, LIFT_Z);
    cup = robot.see("red_cup");
    let [cWpX, cWpY] = getPath(cup.x, cup.y);
    yield* robot.moveTo(cWpX, cWpY, LIFT_Z);
    
    // 3. Place on cup
    cup = robot.see("red_cup"); // Refresh position
    yield* robot.moveTo(cup.x, cup.y, LIFT_Z);
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE / 2 + 0.01);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, LIFT_Z);

    // 4. Verify stack
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    let d = Math.sqrt((finalBlock.x - finalCup.x)**2 + (finalBlock.y - finalCup.y)**2);
    if (d < 0.04) {
      robot.log("task complete");
      robot.done();
      return;
    }
    attempts++;
  }
}
