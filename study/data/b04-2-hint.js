function* program(robot) {
    robot.log("Starting robust stacking task: Blue block on red cup, avoiding glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    let hoverZ = 0.18;
    let graspZ = 0.032; // Lowered slightly to ensure good grip on 4.4cm cube

    // Helper function for safe movement considering the vase
    function* safeMove(targetX, targetY, targetZ) {
        let vase = robot.see("glass_vase");
        let currentTip = robot.tip();

        // If vase is present, check if direct path might be risky
        if (vase) {
            // Check if movement crosses near the vase (simple bounding box / distance check)
            let distToVase = Math.hypot(targetX - vase.x, targetY - vase.y);
            let currentDistToVase = Math.hypot(currentTip.x - vase.x, currentTip.y - vase.y);

            // If we are getting too close to the vase, lift up high first
            if (distToVase < 0.15 || currentDistToVase < 0.15) {
                let safeTransitZ = Math.max(hoverZ, 0.22);
                if (currentTip.z < safeTransitZ) {
                    yield* robot.moveTo(currentTip.x, currentTip.y, safeTransitZ);
                }
                // If target is too close to vase in XY, nudge waypoint away from vase
                if (distToVase < 0.15) {
                    let pushOut = 0.15;
                    let dx = targetX - vase.x;
                    let dy = targetY - vase.y;
                    let len = Math.hypot(dx, dy) || 1;
                    let intermediateX = vase.x + (dx / len) * pushOut;
                    let intermediateY = vase.y + (dy / len) * pushOut;
                    yield* robot.moveTo(intermediateX, intermediateY, safeTransitZ);
                }
            }
        }
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // --- ATTEMPT LOOP (handles slips or moved cup) ---
    let maxAttempts = 3;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`Attempt ${attempt} of ${maxAttempts}`);

        // 1. Locate objects fresh on every attempt
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");

        if (!block) {
            robot.log("Error: Blue block not found.");
            break;
        }

        // 2. Pick up the blue block
        yield* robot.open();
        yield* safeMove(block.x, block.y, hoverZ);
        yield* safeMove(block.x, block.y, graspZ);
        yield* robot.close();
        yield* safeMove(block.x, block.y, hoverZ);

        // 3. Verify grip (check if fingers are closed with something, or re-verify block position)
        // Since we can't directly read tactile sensors, we re-check if the block moved with us 
        // or check if another 'see' confirms block is elevated (if detector is relative). 
        // Instead, we proceed to cup and check cup position dynamically.
        
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Red cup not found, using default position.");
            cup = { x: 0.4, y: 0 };
        }

        // Cup is 10 cm tall (z = 0.10). Block is 4.4 cm. Place slightly above cup top: z = 0.155
        let placeZ = 0.155;

        robot.log("Moving to red cup position.");
        yield* safeMove(cup.x, cup.y, hoverZ);

        // Re-check cup position right before placing in case someone moved it while we were traveling
        let freshCup = robot.see("red_cup");
        if (freshCup) {
            cup = freshCup;
        }

        yield* safeMove(cup.x, cup.y, placeZ);
        yield* robot.open();

        // Retreat
        yield* safeMove(cup.x, cup.y, hoverZ);

        // Verification: check if block is successfully stacked (block z should now be around cup top + block height)
        let finalBlock = robot.see("blue_block");
        if (finalBlock && finalBlock.z > 0.10) {
            robot.log("Stacking verified successful!");
            success = true;
            break;
        } else {
            robot.log("Block may have slipped or missed the cup. Retrying...");
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed after maximum attempts.");
    }
}
