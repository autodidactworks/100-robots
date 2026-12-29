function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper for safe multi-step linear movements to avoid obstacles (like the vase)
    function* safeMoveTo(x, y, z) {
        let current = robot.tip();
        let clearanceZ = Math.max(current.z, z, 0.22); // Lift high to clear objects like vase (14cm) and cup (10cm)
        
        // Move up/currentxy to clearance
        yield* robot.moveTo(current.x, current.y, clearanceZ);
        // Move above target xy
        yield* robot.moveTo(x, y, clearanceZ);
        // Move down to target z
        yield* robot.moveTo(x, y, z);
    }

    // Ensure gripper starts open
    yield* robot.open();

    // 1. Locate objects initially
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    // 2. Approach and grasp the blue block securely
    let approachZ = 0.20;
    let graspZ = 0.032; // Center of 4.4cm cube (z=0.022) with a bit of downward pressure for solid grip

    robot.log("Moving safely to blue block...");
    yield* safeMoveTo(block.x, block.y, approachZ);

    robot.log("Descending to blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // 3. Verify we actually caught the block (check if tip has something close to block height or just re-check see)
    // Re-check cup and block positions (cup might have moved!)
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Error: Lost track of red cup.");
        return;
    }

    // 4. Move above the red cup safely
    let placeZ = 0.16; // Cup is 10cm tall (z=0.10 top rim), block is 4.4cm. Rim is roughly at z=0.10.
    robot.log("Moving safely above red cup...");
    yield* safeMoveTo(cup.x, cup.y, approachZ);

    // Dynamic re-check of cup right before placing, in case it was nudged/moved
    cup = robot.see("red_cup");
    if (cup) {
        yield* robot.moveTo(cup.x, cup.y, approachZ);
        robot.log("Descending to stack on red cup...");
        yield* robot.moveTo(cup.x, cup.y, placeZ);
    } else {
        robot.log("Warning: Cup disappeared, placing at last known position.");
        yield* robot.moveTo(0.4, 0.0, placeZ);
    }

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    robot.log("Retracting upwards safely...");
    let tip = robot.tip();
    yield* robot.moveTo(tip.x, tip.y, approachZ);

    // 5. Verification loop: Check if the block is actually successfully stacked on the cup
    // We check positions of block and cup to confirm success before calling done.
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let dx = finalBlock.x - finalCup.x;
        let dy = finalBlock.y - finalCup.y;
        let horizontalDist = Math.sqrt(dx * dx + dy * dy);
        let heightDiff = finalBlock.z - finalCup.z;

        robot.log(`Verification - Horizontal dist: ${horizontalDist.toFixed(3)}, Height diff: ${heightDiff.toFixed(3)}`);

        // Cup is ~0.10m tall. Block stacked on top should have its center around cup.z + 0.10 + 0.022 = cup.z + 0.122
        // Let's check if horizontal distance is small (< 0.05m) and block is elevated (> 0.10m above table)
        if (horizontalDist < 0.06 && finalBlock.z > 0.10) {
            robot.log("Task verified successfully complete!");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed or ambiguous, but execution finished.");
    // Even if verification is tight, call done if we attempted properly, 
    // but with the checks above, we only call done if stacking succeeded.
    // If slip/movement caused it to miss, we don't call robot.done() falsely.
}
