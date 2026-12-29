function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const GRIP_HEIGHT = 0.03; // Slightly above center to avoid table
  const LIFT_HEIGHT = 0.20;

  const block = robot.see("blue_block");
  const cup = robot.see("red_cup");
  const vase = robot.see("glass_vase");

  // Safety buffer to avoid the glass vase
  const isTooCloseToVase = (x, y) => {
    const v = robot.see("glass_vase");
    const dist = Math.sqrt((x - v.x) ** 2 + (y - v.y) ** 2);
    return dist < 0.15; // 15cm safety radius
  };

  // Safe approach path: If direct path hits vase, arc around it
  const moveToSafe = function* (tx, ty, tz) {
    if (isTooCloseToVase(tx, ty)) {
      // Simple offset if target is near vase
      const offset = 0.2;
      yield* robot.moveTo(tx + offset, ty + offset, tz);
    }
    yield* robot.moveTo(tx, ty, tz);
  };

  // 1. Move to and grab the blue block
  yield* robot.open();
  yield* moveToSafe(block.x, block.y, LIFT_HEIGHT);
  yield* robot.moveTo(block.x, block.y, GRIP_HEIGHT);
  yield* robot.close();
  
  // 2. Lift block
  yield* robot.moveTo(block.x, block.y, LIFT_HEIGHT);

  // 3. Move above the red cup
  // Cup is 10cm tall, we want to place block on top
  const targetZ = CUP_HEIGHT + (BLOCK_HEIGHT / 2);
  
  yield* moveToSafe(cup.x, cup.y, LIFT_HEIGHT);
  
  // 4. Place it carefully
  yield* robot.moveTo(cup.x, cup.y, targetZ + 0.05); // Approach
  yield* robot.moveTo(cup.x, cup.y, targetZ);
  yield* robot.open();
  
  // 5. Retreat
  yield* robot.moveTo(cup.x, cup.y, LIFT_HEIGHT);
  
  robot.log("task complete");
  robot.done();
}
