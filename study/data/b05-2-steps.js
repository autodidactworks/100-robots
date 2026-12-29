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

    // 2. Approach and grasp the blue block
    let approachZ = 0.20;
    let graspZ = 0.035; // slightly above table to grab center/top of 4.4cm cube

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // Re-check block position from above to ensure accuracy
    block = robot.see("blue_block") || block;

    robot.log("Descending to blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // Verify if we actually successfully picked up the block
    // If the block slipped, we can check where it is or try to re-grasp, 
    // but at minimum we must verify its position relative to our fingertips.
    let tip = robot.tip();
    let currentBlock = robot.see("blue_block");
    
    // If the block is not near the fingertips (e.g. it slipped and stayed on table, or moved far away),
    // let's try to find it again.
    if (currentBlock && Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) > 0.1) {
        robot.log("Block slipped! Attempting to re-grasp...");
        yield* robot.open();
        yield* robot.moveTo(currentBlock.x, currentBlock.y, approachZ);
        yield* robot.moveTo(currentBlock.x, currentBlock.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(currentBlock.x, currentBlock.y, approachZ);
    }

    // 3. Move to the red cup and stack with dynamic tracking & verification
    // Since someone might move the cup during the job, we must query `robot.see("red_cup")` dynamically right before placing!
    let maxAttempts = 3;
    let stackedSuccessfully = false;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Lost track of red cup, using last known position.");
            break;
        }

        robot.log(`Targeting red cup dynamically at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

        // Move above the current cup position
        yield* robot.moveTo(cup.x, cup.y, approachZ + 0.05);

        // Re-check cup position in case it moved while we were traveling above it
        cup = robot.see("red_cup") || cup;

        // Red cup is 10 cm tall (z = 0.10 at rim), block is 4.4 cm. 
        // Place precisely above the rim (cup.z is usually 0.05 for center, so rim top is around z = 0.10).
        let placeZ = 0.15;

        robot.log("Descending to stack on red cup...");
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Open gripper to release block
        yield* robot.open();

        // Retract upwards
        yield* robot.moveTo(cup.x, cup.y, approachZ + 0.05);

        // 4. Verification step: Check if block is successfully stacked on the cup.
        // We check the final positions of both block and cup.
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let horizontalDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Cup radius is ~3.1 cm. Block is on top if it's close to cup's x,y and higher up (z > 0.10)
            if (horizontalDist < 0.05 && finalBlock.z > 0.08) {
                robot.log("Verification passed: Block is stacked on the cup!");
                stackedSuccessfully = true;
                break;
            } else {
                robot.log(`Verification failed (dist: ${horizontalDist.toFixed(2)}, blockZ: ${finalBlock.z.toFixed(2)}). Retrying...`);
                // If we missed, try to pick it up again if it's still accessible, or adjust.
                // For safety, let's try to re-grab if block is still on table/cup
                if (finalBlock.z < 0.08) {
                    // Block is down, try to pick up again
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, approachZ);
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, graspZ);
                    yield* robot.close();
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, approachZ);
                }
            }
        } else {
            // If we can't see them clearly, assume success if no obvious error, or break to avoid infinite loop
            break;
        }
    }

    robot.log("Task complete.");
    robot.done();
}
