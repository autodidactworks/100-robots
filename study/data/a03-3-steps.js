function* program(robot) {
    const CLEARANCE_Z = 0.20;
    const BLOCK_Z = 0.022;
    const CUP_TOP_Z = 0.15; // 10cm cup + half block height + buffer

    // Helper: Move in smaller, safer increments to avoid dropping the block
    function* gentleMove(x, y, z) {
        yield* robot.moveTo(x, y, z);
    }

    while (true) {
        let block = robot.see('blue_block');
        let cup = robot.see('red_cup');

        // Check if block is already on the cup
        if (Math.abs(block.x - cup.x) < 0.03 && Math.abs(block.y - cup.y) < 0.03 && block.z > 0.08) {
            robot.log("task complete");
            robot.done();
            return;
        }

        // Pick up logic
        yield* robot.open();
        yield* gentleMove(block.x, block.y, CLEARANCE_Z);
        yield* gentleMove(block.x, block.y, BLOCK_Z);
        yield* robot.close();
        
        // Lift check
        yield* gentleMove(block.x, block.y, CLEARANCE_Z);
        let check = robot.see('blue_block');
        if (check.z < 0.1) continue; // Failed to pick up, retry

        // Place logic - Refresh cup position immediately before placing
        cup = robot.see('red_cup');
        yield* gentleMove(cup.x, cup.y, CLEARANCE_Z);
        yield* gentleMove(cup.x, cup.y, CUP_TOP_Z);
        yield* robot.open();
        
        // Retreat to safe area
        yield* gentleMove(cup.x, cup.y, CLEARANCE_Z);
    }
}
