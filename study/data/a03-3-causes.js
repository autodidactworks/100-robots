function* program(robot) {
    const GRIP_Z = 0.022;
    const CLEARANCE_Z = 0.20;
    const CUP_TOP = 0.15; // Adjusted to ensure block is released above the cup

    // Helper: verify if the block is held
    function* isHoldingBlock(block) {
        let tip = robot.tip();
        let dist = Math.sqrt(Math.pow(tip.x - block.x, 2) + Math.pow(tip.y - block.y, 2));
        return dist < 0.03; 
    }

    // 1. Pick up the blue block
    let block = robot.see('blue_block');
    yield* robot.open();
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
    yield* robot.moveTo(block.x, block.y, GRIP_Z);
    yield* robot.close();
    
    // Check if we actually caught it
    let currentBlock = robot.see('blue_block');
    if (Math.sqrt(Math.pow(currentBlock.x - robot.tip().x, 2) + Math.pow(currentBlock.y - robot.tip().y, 2)) > 0.05) {
        // If slip detected, try to re-acquire
        yield* robot.open();
        yield* robot.moveTo(currentBlock.x, currentBlock.y, GRIP_Z);
        yield* robot.close();
    }

    yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE_Z);

    // 2. Move to the red cup (re-query cup position due to potential movement)
    let cup = robot.see('red_cup');
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

    // 3. Precise placement
    // Re-check cup one last time before descent
    cup = robot.see('red_cup');
    yield* robot.moveTo(cup.x, cup.y, CUP_TOP);
    
    // Release
    yield* robot.open();
    
    // 4. Retreat and signal
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
    
    robot.log("task complete");
    robot.done();
}
