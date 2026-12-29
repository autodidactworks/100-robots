function* program(robot) {
    robot.log("Starting ultra-robust task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    let maxAttempts = 5;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`--- Attempt ${attempt} ---`);

        // 1. Locate objects dynamically right now
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Error: Could not find blue block or red cup.");
            return;
        }

        let approachZ = 0.22;

        // 2. Approach and grasp the blue block
        robot.log("Moving above blue block...");
        yield* robot.moveTo(block.x, block.y, approachZ);

        robot.log("Descending to blue block...");
        // Grip securely at z = 0.022 (half of 4.4cm cube)
        yield* robot.moveTo(block.x, block.y, 0.022);

        robot.log("Closing gripper on blue block...");
        yield* robot.close();

        robot.log("Lifting blue block...");
        yield* robot.moveTo(block.x, block.y, approachZ);

        // Verify if block was actually successfully lifted
        let blockCheck = robot.see("blue_block");
        if (!blockCheck || blockCheck.z < 0.08) {
            robot.log("Block slipped out or wasn't grabbed! Opening and retrying...");
            yield* robot.open();
            yield* robot.moveTo(block.x, block.y, approachZ); // clear area
            continue;
        }

        // 3. Re-check cup and vase positions right before transit
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");
        let targetX = cup.x;
        let targetY = cup.y;
        let targetZ = 0.145; // Cup is 0.10m tall + block half-height 0.022m = 0.122m + small clearance

        // 4. Navigate safely avoiding the glass vase
        // Use a much wider clearance around the vase to prevent knocking it over (vase is fragile, radius ~2.6cm + margin)
        let safeTransitZ = 0.28; // Higher transit to clear everything safely
        let midX = (block.x + targetX) / 2;
        let midY = (block.y + targetY) / 2;

        if (vase) {
            // Check if direct line or waypoint is too close to the vase (vase radius ~0.026 + safety buffer 0.12)
            let distToVase = Math.hypot(midX - vase.x, midY - vase.y);
            if (distToVase < 0.15 || Math.abs(vase.x - midX) < 0.12 && Math.abs(vase.y - midY) < 0.12) {
                // Push waypoint away from vase in Y direction, or toward the outer edge
                midY += (vase.y >= 0) ? -0.22 : 0.22;
            }
            robot.log("Moving via wide safe waypoint to avoid vase...");
            yield* robot.moveTo(midX, midY, safeTransitZ);
        }

        // 5. Final approach to cup: re-verify cup position in case it was moved
        cup = robot.see("red_cup");
        targetX = cup.x;
        targetY = cup.y;

        robot.log("Moving above red cup...");
        yield* robot.moveTo(targetX, targetY, approachZ);

        robot.log("Lowering block onto red cup...");
        yield* robot.moveTo(targetX, targetY, targetZ);

        robot.log("Opening gripper...");
        yield* robot.open();

        robot.log("Retracting safely...");
        yield* robot.moveTo(targetX, targetY, approachZ);

        // 6. Verification step: check if block is successfully stacked on the cup
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Cup radius is ~3.1cm. Block successfully placed if distance is < 0.035m and block is high up (> 0.08m)
            if (dist < 0.035 && finalBlock.z > 0.08) {
                success = true;
                break;
            } else {
                robot.log(`Verification failed: distance to cup is ${dist.toFixed(3)}m, block z is ${finalBlock.z.toFixed(3)}m. Retrying...`);
                // Move away before next attempt
                yield* robot.moveTo(finalBlock.x, finalBlock.y, approachZ);
            }
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to stack block after max attempts.");
    }
}
