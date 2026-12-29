function* program(robot) {
  const getDist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  
  // Safe movement to avoid the glass vase (radius 0.15m)
  const safeMove = function* (tx, ty, tz) {
    const vase = robot.see("glass_vase");
    const tip = robot.tip();
    // If the path to target is obstructed by the vase, arc around it
    if (getDist({x: tx, y: ty}, vase) < 0.15 || getDist(tip, vase) < 0.15) {
      const arcX = vase.x + (tx > vase.x ? 0.2 : -0.2);
      yield* robot.moveTo(arcX, vase.y, 0.2); 
    }
    yield* robot.moveTo(tx, ty, tz);
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    yield* robot.open();
    const block = robot.see("blue_block");
    yield* safeMove(block.x, block.y, 0.15);
    yield* robot.moveTo(block.x, block.y, 0.02);
    yield* robot.close();
    
    // Verify block is in gripper (height should be > 0.05 if picked up)
    if (robot.tip().z < 0.05) continue; 
    
    yield* robot.moveTo(block.x, block.y, 0.15);
    
    const cup = robot.see("red_cup");
    yield* safeMove(cup.x, cup.y, 0.15);
    yield* robot.moveTo(cup.x, cup.y, 0.15);
    yield* robot.moveTo(cup.x, cup.y, 0.144); // Cup 0.10 + Block 0.044
    yield* robot.open();
    
    // Retreat and verify
    yield* robot.moveTo(cup.x, cup.y, 0.20);
    
    const finalBlock = robot.see("blue_block");
    const finalCup = robot.see("red_cup");
    
    // Verify: Block is on top of cup (Z near 0.14) and near X,Y of cup
    const isStacked = Math.abs(finalBlock.z - 0.144) < 0.02 && getDist(finalBlock, finalCup) < 0.03;
    const isReleased = robot.tip().z > 0.15; // Robot moved away
    
    if (isStacked && isReleased) {
      robot.log("task complete");
      robot.done();
      return;
    }
  }
}
