function* program(robot) {
  const BLOCK_SIZE = 0.044;
  const CUP_HEIGHT = 0.10;
  const VASE_RADIUS = 0.06;
  
  function getDist(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  }

  function* moveToSafe(target) {
    const vase = robot.see("glass_vase");
    let targetZ = 0.15;
    let safeX = target.x;
    let safeY = target.y;

    // Arc path: if path crosses near vase, lift higher
    if (vase && getDist({x: safeX, y: safeY}, vase) < VASE_RADIUS + 0.1) {
      targetZ = 0.20; 
    }
    
    yield* robot.moveTo(safeX, safeY, targetZ);
    yield* robot.moveTo(safeX, safeY, target.z);
  }

  let success = false;
  let attempts = 0;

  while (!success && attempts < 3) {
    attempts++;
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");

    yield* robot.open();
    yield* moveToSafe({x: block.x, y: block.y, z: 0.02});
    yield* robot.close();

    // Verify hold
    let tip = robot.tip();
    if (getDist(tip, robot.see("blue_block")) > 0.03) continue;

    // Move to cup
    cup = robot.see("red_cup");
    yield* moveToSafe({x: cup.x, y: cup.y, z: 0.15});
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + 0.01);
    yield* robot.open();
    yield* robot.moveTo(cup.x, cup.y, 0.15);

    // Verify stack
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    if (getDist(finalBlock, finalCup) < 0.03 && finalBlock.z > 0.08) {
      success = true;
    }
  }

  if (success) {
    robot.log("task complete");
    robot.done();
  }
}
