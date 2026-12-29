function* program(robot) {
  const BLOCK_HEIGHT = 0.044;
  const CUP_HEIGHT = 0.10;
  const ATTACH_Z = CUP_HEIGHT + (BLOCK_HEIGHT / 2) + 0.02; // Slightly above for release

  const getDist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

  // Attempt to stack, return true if successful
  const attemptStack = function* () {
    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");
    
    // Pick up
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, 0.15);
    yield* robot.moveTo(block.x, block.y, 0.02);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, 0.15);
    
    // Move to cup
    const cupPos = robot.see("red_cup");
    yield* robot.moveTo(cupPos.x, cupPos.y, 0.15);
    yield* robot.moveTo(cupPos.x, cupPos.y, ATTACH_Z);
    yield* robot.open();
    yield* robot.moveTo(cupPos.x, cupPos.y, 0.15);
    
    // Verify
    const finalBlock = robot.see("blue_block");
    const finalCup = robot.see("red_cup");
    return getDist(finalBlock, finalCup) < 0.04; // Within 4cm is a success
  };

  // Retry logic to handle slips or moving objects
  let success = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (yield* attemptStack()) {
      success = true;
      break;
    }
  }

  if (success) {
    robot.log("task complete");
    robot.done();
  }
}
