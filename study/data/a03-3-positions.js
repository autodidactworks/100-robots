function* program(robot) {
    const CLEARANCE_Z = 0.20;
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const GRIP_Z = 0.022; // Height to clear table

    // Helper: Move to a specific point at a safe clearance
    function* moveToSafe(x, y) {
        let current = robot.tip();
        if (current.z < CLEARANCE_Z) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
        }
        yield* robot.moveTo(x, y, CLEARANCE_Z);
    }

    // Main control loop to ensure task success
    let success = false;
    let attempts = 0;

    while (!success && attempts < 3) {
        attempts++;
        
        // 1. Get current target positions
        let block = robot.see('blue_block');
        let cup = robot.see('red_cup');

        // 2. Pick up the block
        yield* robot.open();
        yield* moveToSafe(block.x, block.y);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

        // 3. Re-scan cup position right before drop
        cup = robot.see('red_cup');
        yield* moveToSafe(cup.x, cup.y);
        
        // 4. Place
        let dropZ = CUP_HEIGHT + (BLOCK_SIZE / 2);
        yield* robot.moveTo(cup.x, cup.y, dropZ);
        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

        // 5. Verification: Check if block ended up near the cup
        let finalBlock = robot.see('blue_block');
        let finalCup = robot.see('red_cup');
        let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        
        if (dist < 0.04) { // Within 4cm is a success
            success = true;
        } else {
            yield* robot.open(); // Reset for retry
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    }
}
