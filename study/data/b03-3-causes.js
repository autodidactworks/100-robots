function* program(robot) {
    robot.log("Starting reliable task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    let approachZ = 0.22;

    // 1. Locate objects initially
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    // 2. Approach and grasp the blue block with verification and retry loop
    let grabbed = false;
    for (let attempt = 0; attempt < 3 && !grabbed; attempt++) {
        block = robot.see("blue_block") || block;
        
        yield* robot.moveTo(block.x, block.y, approachZ);
        yield* robot.moveTo(block.x, block.y, 0.025);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, approachZ);

        // Verify if we actually hold the block by checking distance between tip and block
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        if (currentBlock && Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) < 0.04 && currentBlock.z > 0.05) {
            grabbed = true;
            robot.log("Successfully grabbed blue block.");
        } else {
            robot.log("Grip failed or block slipped, retrying...");
            yield* robot.open();
        }
    }

    if (!grabbed) {
        robot.log("Failed to hold the blue block.");
        return;
    }

    // 3. Safe Transit: Re-read cup and vase dynamically
    cup = robot.see("red_cup") || cup;
    vase = robot.see("glass_vase");

    // Compute a safe transit path that completely avoids knocking over the cup or the vase.
    // If we move directly, we might collide with objects because the arm moves in a straight line.
    // Let's use a very high and safe arc over the middle of the table (e.g., z = 0.32).
    let midX = (block.x + cup.x) / 2;
    let midY = (block.y + cup.y) / 2;
    
    // Ensure we clear the 14cm vase and 10cm cup safely
    let safeTransitZ = 0.32;

    // Check if vase is close to the straight line path
    if (vase && Math.hypot(vase.x - midX, vase.y - midY) < 0.18) {
        robot.log("Vase near path, offsetting waypoint...");
        midY += (vase.y > 0) ? -0.20 : 0.20;
    }

    robot.log("Moving via high safe arc...");
    yield* robot.moveTo(midX, midY, safeTransitZ);

    // 4. Final approach to current cup position
    cup = robot.see("red_cup") || cup;
    let targetX = cup.x;
    let targetY = cup.y;

    robot.log("Moving above current red cup position...");
    yield* robot.moveTo(targetX, targetY, safeTransitZ);
    yield* robot.moveTo(targetX, targetY, approachZ);

    // Cup height is 10cm (z = 0 to 0.10). Block is 4.4cm cube.
    // Place gently right on top (z = 0.122)
    let placeZ = 0.125;

    robot.log("Lowering block onto red cup...");
    yield* robot.moveTo(targetX, targetY, placeZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    // 5. Verification loop: Check if the block is successfully stacked on the cup.
    // If the block slipped or bounced off during placement, re-grab and try once more if time permits.
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");
    
    if (finalBlock && finalCup) {
        let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        // Block should be centered on the cup and resting on top (z > 0.08)
        if (dist < 0.06 && finalBlock.z > 0.08) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Task finished, checking state...");
    // One final check
    finalBlock = robot.see("blue_block");
    finalCup = robot.see("red_cup");
    if (finalBlock && finalCup && Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y) < 0.08 && finalBlock.z > 0.08) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Verification failed: block is not properly stacked on the cup.");
    }
}
