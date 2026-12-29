function* program(robot) {
    const CLEARANCE_Z = 0.20;
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const GRIP_Z = 0.022;

    // Helper to move safely
    function* safeMoveTo(x, y, z) {
        let current = robot.tip();
        // Lift to clearance if we are too low
        if (current.z < CLEARANCE_Z) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
        }
        yield* robot.moveTo(x, y, CLEARANCE_Z);
        yield* robot.moveTo(x, y, z);
    }

    // Try to pick up the block with a retry loop
    let blockAttached = false;
    while (!blockAttached) {
        let block = robot.see('blue_block');
        yield* robot.open();
        yield* safeMoveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        
        // Verify grip: lift slightly and check if the block moved with us
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
        let currentBlock = robot.see('blue_block');
        if (Math.abs(currentBlock.z - CLEARANCE_Z) < 0.05) {
            blockAttached = true;
        }
    }

    // Move to cup position with polling to handle objects moving
    let placed = false;
    while (!placed) {
        let cup = robot.see('red_cup');
        // Check if vase is close to path or target (not strictly needed, but good practice)
        
        // Approach the cup
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
        yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
        
        yield* robot.open();
        
        // Check if block was placed (is it near the cup's Z?)
        let finalBlock = robot.see('blue_block');
        if (Math.abs(finalBlock.z - (CUP_HEIGHT + BLOCK_SIZE/2)) < 0.02) {
            placed = true;
        }
        
        // If it fell or missed, retreat and retry
        yield* robot.moveTo(finalBlock.x, finalBlock.y, CLEARANCE_Z);
    }

    robot.log("task complete");
    robot.done();
}
