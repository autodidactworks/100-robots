function* program(robot) {
    robot.log("Starting reliable stacking task.");

    function* safeMoveTo(x, y, z) {
        let current = robot.tip();
        let clearanceZ = Math.max(current.z, z, 0.22);
        yield* robot.moveTo(current.x, current.y, clearanceZ);
        yield* robot.moveTo(x, y, clearanceZ);
        yield* robot.moveTo(x, y, z);
    }

    // Main retry loop for robustness against slips and moving objects
    for (let attempt = 0; attempt < 3; attempt++) {
        robot.log(`Attempt ${attempt + 1} to stack block on cup.`);
        
        yield* robot.open();

        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");

        if (!block || !cup) {
            robot.log("Missing block or cup.");
            continue;
        }

        // 1. Pick up the block securely
        let approachZ = 0.20;
        let graspZ = 0.032;

        yield* safeMoveTo(block.x, block.y, approachZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        
        // Brief pause/lift to confirm block is held (check if tip has something or re-verify)
        yield* robot.moveTo(block.x, block.y, approachZ);

        // Check if we actually picked up the block (block.z should now be higher, or we can check via see)
        let checkBlock = robot.see("blue_block");
        if (!checkBlock || checkBlock.z < 0.08) {
            robot.log("Grip failed (block slipped), retrying...");
            continue;
        }

        // 2. Approach cup dynamically (in case cup moved)
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost cup, retrying...");
            continue;
        }

        let placeZ = 0.15; // Just above 10cm cup
        yield* safeMoveTo(cup.x, cup.y, approachZ);

        // Re-check cup position right before placing
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost cup during approach, retrying...");
            continue;
        }

        yield* robot.moveTo(cup.x, cup.y, placeZ);
        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, approachZ);

        // 3. Verify success
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let dx = finalBlock.x - finalCup.x;
            let dy = finalBlock.y - finalCup.y;
            let horizontalDist = Math.sqrt(dx * dx + dy * dy);

            robot.log(`Verification distance: ${horizontalDist.toFixed(3)}`);

            // If block is close to top of cup (stacked)
            if (horizontalDist < 0.05 && finalBlock.z > 0.10) {
                robot.log("Task successfully completed!");
                robot.done();
                return;
            }
        }
        robot.log("Stacking verification failed, retrying...");
    }

    robot.log("Max attempts reached.");
}
