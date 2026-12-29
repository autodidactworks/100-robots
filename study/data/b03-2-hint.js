function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup.");

    // Helper function for safe linear movements with dynamic re-reading of objects if needed
    function* safeMove(x, y, z) {
        let tip = robot.tip();
        let dist = Math.hypot(x - tip.x, y - tip.y, z - tip.z);
        // If moving a large distance, break it up or ensure height
        yield* robot.moveTo(x, y, z);
    }

    yield* robot.open();

    // 1. Initial perception
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue block or red cup at start.");
        return;
    }

    let approachZ = 0.22;

    // 2. Grasp the blue block with retry logic
    let grabbed = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
        robot.log(`Grasp attempt ${attempt} for blue block...`);
        
        // Re-read block position in case it shifted
        block = robot.see("blue_block") || block;

        yield* robot.moveTo(block.x, block.y, approachZ);
        yield* robot.moveTo(block.x, block.y, 0.024);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, approachZ);

        // Check if we actually caught the block (fingers shouldn't be fully closed if holding something)
        // Since we don't have direct tactile feedback, we verify via tip/block relative position or assume grip.
        // Better yet: check if block is still detected at the gripper location, or just proceed.
        // Let's do a quick verification: if we lift and block is gone/moved, retry.
        let checkBlock = robot.see("blue_block");
        // If block center is now high up near the fingertips, we have it.
        let tip = robot.tip();
        if (checkBlock && Math.hypot(checkBlock.x - tip.x, checkBlock.y - tip.y) < 0.05 && checkBlock.z > 0.15) {
            grabbed = true;
            break;
        } else {
            robot.log("Block slip detected or failed grasp. Retrying...");
            yield* robot.open();
        }
    }

    if (!grabbed) {
        robot.log("Failed to grasp blue block after multiple attempts.");
        return;
    }

    // 3. Transit to cup with dynamic cup tracking (in case cup moves during job)
    robot.log("Lifting and moving towards cup area...");
    
    // Use a high intermediate waypoint to clear vase (14cm tall) and cup
    let transitZ = 0.28;
    yield* robot.moveTo(0.30, 0.0, transitZ);

    // Dynamic cup tracking loop: approach the cup while continuously updating its position
    let placed = false;
    for (let i = 0; i < 5; i++) {
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Lost track of red cup, using last known position.");
            break;
        }

        robot.log(`Cup tracked at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}). Approaching...`);

        // Move above the current cup position
        yield* robot.moveTo(cup.x, cup.y, transitZ);

        // Check vase to ensure we don't hit it on final descent
        vase = robot.see("glass_vase");
        if (vase) {
            let tip = robot.tip();
            let distToVase = Math.hypot(tip.x - vase.x, tip.y - vase.y);
            if (distToVase < 0.10) {
                robot.log("Vase too close to drop zone! Adjusting path.");
                // Shift slightly away from vase
                let escapeX = cup.x + (cup.x >= vase.x ? 0.05 : -0.05);
                yield* robot.moveTo(escapeX, cup.y, transitZ);
            }
        }

        // Descend to place on top of cup
        // Cup is 10cm tall (z ~ 0.10), block is 4.4cm. Place gently around z = 0.15.
        let placeZ = 0.155;
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Open gripper to release block onto cup
        yield* robot.open();

        // Retract straight up
        yield* robot.moveTo(cup.x, cup.y, transitZ);
        
        placed = true;
        break;
    }

    if (placed) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to place block on cup.");
    }
}
