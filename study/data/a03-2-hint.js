function* program(robot) {
    const CLEARANCE_Z = 0.20;
    const HOVER_Z = 0.15;
    
    // Helper to move safely
    function* moveToSafe(x, y, z) {
        let current = robot.tip();
        if (current.z < CLEARANCE_Z) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
        }
        yield* robot.moveTo(x, y, CLEARANCE_Z);
        yield* robot.moveTo(x, y, z);
    }

    while (true) {
        let block = robot.see('blue_block');
        let cup = robot.see('red_cup');
        
        // 1. If we don't have the block, go pick it up
        // We check if we are holding it by comparing current tip to block position
        let tip = robot.tip();
        let holding = (Math.abs(tip.x - block.x) < 0.02 && Math.abs(tip.y - block.y) < 0.02 && tip.z > 0.05);

        if (!holding) {
            yield* robot.open();
            yield* moveToSafe(block.x, block.y, 0.02);
            yield* robot.close();
            // Verify pick
            let check = robot.tip();
            if (check.z < 0.05) continue; // Failed to lift, retry
        }

        // 2. Refresh cup position before placing
        cup = robot.see('red_cup');
        
        // 3. Move above cup
        yield* moveToSafe(cup.x, cup.y, 0.15);
        
        // 4. Final verify: did the cup move while we were moving?
        let cupNow = robot.see('red_cup');
        if (Math.abs(cupNow.x - cup.x) > 0.02 || Math.abs(cupNow.y - cup.y) > 0.02) {
            continue; // Cup moved, re-target
        }

        // 5. Place
        yield* robot.moveTo(cupNow.x, cupNow.y, 0.12);
        yield* robot.open();
        yield* robot.moveTo(cupNow.x, cupNow.y, CLEARANCE_Z);
        
        // 6. Final verification
        let finalBlock = robot.see('blue_block');
        if (Math.abs(finalBlock.x - cupNow.x) < 0.05 && Math.abs(finalBlock.y - cupNow.y) < 0.05) {
            robot.log("task complete");
            robot.done();
            return;
        }
        // If not stacked (e.g. dropped or missed), loop restarts
    }
}
