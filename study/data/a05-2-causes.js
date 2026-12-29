function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const SAFE_Z = 0.20; // Increased height for safety
  
  function* getSafePosition(target, offsetZ = 0) {
    return { x: target.x, y: target.y, z: target.z + offsetZ };
  }

  while (true) {
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup || !vase) break;

    // Pick up phase
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, SAFE_Z);
    yield* robot.moveTo(block.x, block.y, BLOCK_HEIGHT / 2);
    yield* robot.close();

    // Verify pick
    let currentBlock = robot.see("blue_block");
    let tip = robot.tip();
    let dist = Math.sqrt((currentBlock.x - tip.x)**2 + (currentBlock.y - tip.y)**2);
    
    if (dist < 0.05) {
      // Pick successful, move to cup
      yield* robot.moveTo(tip.x, tip.y, SAFE_Z);
      
      // Re-scan cup location just before placement
      let freshCup = robot.see("red_cup");
      
      // Arc path: move to intermediate to avoid vase
      // Check if vase is between current and cup
      let midX = (tip.x + freshCup.x) / 2;
      let midY = (tip.y + freshCup.y) / 2;
      let distToVase = Math.sqrt((midX - vase.x)**2 + (midY - vase.y)**2);
      
      if (distToVase < 0.1) {
        yield* robot.moveTo(freshCup.x + 0.1, freshCup.y + 0.1, SAFE_Z);
      }
      
      yield* robot.moveTo(freshCup.x, freshCup.y, SAFE_Z);
      yield* robot.moveTo(freshCup.x, freshCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
      yield* robot.open();
      yield* robot.moveTo(freshCup.x, freshCup.y, SAFE_Z);
      
      robot.log("task complete");
      robot.done();
      return;
    }
    // If not picked up, loop will restart and try again
  }
}
