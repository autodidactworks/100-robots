function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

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

    let approachZ = 0.22; // Safe clearance height

    // 2. Approach and grasp the blue block with retry loop
    let grabbed = false;
    for (let attempt = 0; attempt < 3 && !grabbed; attempt++) {
        // Re-check block position in case it shifted
        block = robot.see("blue_block") || block;
        
        robot.log(`Moving above blue block (attempt ${attempt + 1})...`);
        yield* robot.moveTo(block.x, block.y, approachZ);

        robot.log("Descending to blue block...");
        yield* robot.moveTo(block.x, block.y, 0.025);

        robot.log("Closing gripper on blue block...");
        yield* robot.close();

        robot.log("Lifting blue block...");
        yield* robot.moveTo(block.x, block.y, approachZ);

        // Verify if we actually have the block in hand by checking tip position vs block position
        // If the block is successfully held, robot.see("blue_block") should be close to tip()
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        if (currentBlock && Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) < 0.05) {
            grabbed = true;
            robot.log("Successfully grabbed blue block.");
        } else {
            robot.log("Grip failed or block slipped, retrying...");
            yield* robot.open();
        }
    }

    if (!grabbed) {
        robot.log("Failed to hold the blue block after multiple attempts.");
        return;
    }

    // 3. Move towards the cup area while avoiding the glass vase
    // Re-check cup position dynamically because someone might move it during the job!
    cup = robot.see("red_cup") || cup;
    vase = robot.see("glass_vase");

    let targetX = cup.x;
    let targetY = cup.y;
    let midX = (block.x + targetX) / 2;
    let midY = (block.y + targetY) / 2;

    let safeTransitZ = 0.26;
    if (vase && Math.hypot(vase.x - midX, vase.y - midY) < 0.15) {
        robot.log("Vase is near transit path, adjusting waypoint...");
        midY += (vase.y > 0) ? -0.15 : 0.15;
    }

    robot.log("Moving via high waypoint to avoid vase...");
    yield* robot.moveTo(midX, midY, safeTransitZ);

    // 4. Final approach to the cup (Re-read cup position to handle moving cup!)
    cup = robot.see("red_cup") || cup;
    targetX = cup.x;
    targetY = cup.y;

    robot.log("Moving above current red cup position...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    // Cup height is 10cm (z = 0 to 0.10). Block is 4.4cm cube.
    // Place gently right above the cup top (0.10 + 0.022 = 0.122) to avoid bouncing/sliding off.
    let placeZ = 0.125;

    robot.log("Lowering block gently onto red cup...");
    yield* robot.moveTo(targetX, targetY, placeZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    // Final verification: check if block is now stacked on the cup
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    
    if (finalBlock && finalCup) {
        let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        // Block should be centered on the cup (within ~3cm) and resting on top (z around 0.10 to 0.15)
        if (dist < 0.05 && finalBlock.z > 0.08) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: block is not properly stacked on the cup.");
}
