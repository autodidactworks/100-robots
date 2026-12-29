function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    let maxAttempts = 3;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`--- Attempt ${attempt} ---`);

        // 1. Locate objects dynamically right now (handles cup movement)
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Error: Could not find blue block or red cup.");
            return;
        }

        robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

        let approachZ = 0.20;

        // 2. Approach and grasp the blue block
        robot.log("Moving above blue block...");
        yield* robot.moveTo(block.x, block.y, approachZ);

        robot.log("Descending to blue block...");
        yield* robot.moveTo(block.x, block.y, 0.025);

        robot.log("Closing gripper on blue block...");
        yield* robot.close();

        // Verify if block actually grasped (check tip position vs block position or check slip)
        // If the block slipped, tip() and block position will differ or block won't have moved with tip.
        let tipBeforeLift = robot.tip();
        let blockBeforeLift = robot.see("blue_block");
        
        robot.log("Lifting blue block...");
        yield* robot.moveTo(block.x, block.y, approachZ);

        let blockAfterLift = robot.see("blue_block");
        if (!blockAfterLift || Math.abs(blockAfterLift.z - 0.022) < 0.01) {
            robot.log("Block slipped out during lift! Retrying...");
            yield* robot.open();
            continue;
        }

        // 3. Re-check cup position right before placing (since cup might move during transit)
        cup = robot.see("red_cup");
        let targetX = cup.x;
        let targetY = cup.y;
        // Cup is 10cm tall (z=0.10), block is 4.4cm cube. Place cleanly on top: z = 0.10 + 0.022 = 0.122 + safety clearance
        let targetZ = 0.145; 

        // 4. Navigate safely avoiding the glass vase
        if (vase) {
            let safeTransitZ = 0.25;
            let midX = (block.x + targetX) / 2;
            let midY = (block.y + targetY) / 2;
            
            // If vase is close to the direct path, arc around it
            if (Math.abs(vase.y - midY) < 0.12 && Math.abs(vase.x - midX) < 0.12) {
                midY += (vase.y > 0) ? -0.18 : 0.18;
            }
            robot.log("Moving via safe waypoint to avoid vase...");
            yield* robot.moveTo(midX, midY, safeTransitZ);
        }

        // Re-check cup position once more to ensure extreme accuracy against moving cup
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

        // 5. Verification step: check if block is actually stacked on the cup
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Cup radius is ~3.1cm (6.2cm wide), block is 4.4cm wide. 
            // If block center is within ~3cm of cup center, it's successfully stacked.
            if (dist < 0.04 && finalBlock.z > 0.08) {
                success = true;
                break;
            } else {
                robot.log(`Verification failed: distance to cup is ${dist.toFixed(3)}m, block z is ${finalBlock.z.toFixed(3)}m. Retrying...`);
            }
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to stack block after multiple attempts.");
    }
}
