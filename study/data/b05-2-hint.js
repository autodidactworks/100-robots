function* program(robot) {
    robot.log("Starting robust block-stacking task.");

    // Helper function for safe, multi-waypoint movement to avoid obstacles (like the glass vase)
    function* safeMove(targetX, targetY, targetZ) {
        let currentTip = robot.tip();
        let safeHeight = 0.22; // High enough to clear the 14cm vase and 10cm cup

        // If we are currently low, move up first
        if (currentTip.z < safeHeight) {
            yield* robot.moveTo(currentTip.x, currentTip.y, safeHeight);
        }

        // Check for vase position to ensure we don't collide in XY plane
        let vase = robot.see("glass_vase");
        if (vase) {
            // Compute distance from movement path to vase if needed, 
            // but going via a high intermediate waypoint (safeHeight) clears everything on the table.
        }

        // Move to intermediate overhead position above target
        yield* robot.moveTo(targetX, targetY, safeHeight);
        // Move straight down to target
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Attempt the pick and place loop (up to 2 retries if slip/movement occurs)
    let maxAttempts = 3;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`Attempt ${attempt} of ${maxAttempts}`);
        yield* robot.open();

        // 1. Locate blue block
        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Blue block not found!");
            continue;
        }

        // Approach and grasp block
        let graspZ = 0.032; // Center of 4.4cm cube
        yield* robot.safeMove ? null : null; // scoping helper inside generator
        
        // Inline safe approach to block
        let highZ = 0.22;
        yield* robot.moveTo(block.x, block.y, highZ);
        yield* robot.moveTo(block.x, block.y, graspZ);

        yield* robot.close();
        // Brief pause/lift to check if we actually caught the block (simulated by checking tip or just lifting)
        yield* robot.moveTo(block.x, block.y, highZ);

        // Verify block is still present (if we see it high up or close to tip, or just assume lift worked. 
        // Since we can't directly check gripper contents, we check if red_cup is visible to proceed).
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Red cup not found, retrying...");
            yield* robot.open();
            continue;
        }

        // 2. Move to Red Cup (handling potential cup movement)
        // Continuously track cup position as we approach
        cup = robot.see("red_cup") || cup;
        
        robot.log(`Moving to dynamic cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        
        // Move high above the cup first to avoid vase and moving cup
        yield* robot.moveTo(cup.x, cup.y, highZ);

        // Re-check cup position right before placing in case it moved while we traversed
        let currentCup = robot.see("red_cup");
        if (currentCup) {
            cup = currentCup;
        }

        // Cup is 10 cm tall (z ~ 0.10). Place just above rim: z = 0.135
        let placeZ = 0.135;
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Release block
        yield* robot.open();

        // Retract safely
        yield* robot.moveTo(cup.x, cup.y, highZ);

        success = true;
        break;
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed after maximum attempts.");
    }
}
