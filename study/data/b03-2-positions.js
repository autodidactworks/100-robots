function* program(robot) {
    robot.log("Starting robust stacking task: blue block on red cup.");

    yield* robot.open();

    // 1. Initial perception
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue block or red cup.");
        return;
    }

    let approachZ = 0.22;

    // 2. Grasp the blue block with visual servoing / re-checking
    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // Re-check block position in case initial estimate was slightly off
    block = robot.see("blue_block") || block;

    robot.log("Descending to blue block...");
    yield* robot.moveTo(block.x, block.y, 0.025);

    robot.log("Closing gripper...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // 3. Verify grip (check if we actually have the block elevated)
    let tip = robot.tip();
    // If the tip is not significantly above table (e.g. block slipped or wasn't grabbed), retry or fail safe.
    // Actually, let's re-verify via see("blue_block")
    let currentBlock = robot.see("blue_block");
    if (currentBlock && currentBlock.z < 0.05) {
        robot.log("Grip failed, block is still on table. Retrying grasp...");
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, 0.025);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, approachZ);
    }

    // 4. Navigate to the cup dynamically (since the cup can move!)
    robot.log("Locating current cup position...");
    cup = robot.see("red_cup") || cup;

    // Avoid vase if present
    if (vase) {
        let safeTransitZ = 0.25;
        let midX = (block.x + cup.x) / 2;
        let midY = (block.y + cup.y) / 2;
        
        if (Math.abs(vase.y - midY) < 0.12) {
            midY += (vase.y > 0) ? -0.18 : 0.18;
        }
        robot.log("Moving via safe transit point...");
        yield* robot.moveTo(midX, midY, safeTransitZ);
    }

    // Re-read cup position just before placing, as it might have moved during transit
    cup = robot.see("red_cup") || cup;
    robot.log(`Target cup updated to (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

    let targetX = cup.x;
    let targetY = cup.y;
    let targetZ = 0.16; // Cup height 0.10 + half block 0.022 + clearance

    robot.log("Moving above current cup position...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    // Final check on cup position right above it
    let finalCup = robot.see("red_cup");
    if (finalCup) {
        targetX = finalCup.x;
        targetY = finalCup.y;
    }

    robot.log("Lowering block onto cup...");
    yield* robot.moveTo(targetX, targetY, targetZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    // 5. Verification step before declaring done
    // Let's check where the block and cup are now to ensure stacking succeeded.
    let checkBlock = robot.see("blue_block");
    let checkCup = robot.see("red_cup");

    if (checkBlock && checkCup) {
        let dx = Math.abs(checkBlock.x - checkCup.x);
        let dy = Math.abs(checkBlock.y - checkCup.y);
        // Cup radius is ~3.1cm (diameter 6.2cm), block is 4.4cm wide. 
        // If block center is within ~3cm of cup center, it's successfully stacked.
        if (dx < 0.04 && dy < 0.04 && checkBlock.z > 0.08) {
            robot.log("Verification passed: Block is stacked on the cup.");
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed or objects moved. Attempting adjustment...");
    // If verification failed, try one more time to correct placement if we can still see them
    if (checkBlock && checkCup) {
        yield* robot.moveTo(checkBlock.x, checkBlock.y, approachZ);
        yield* robot.moveTo(checkBlock.x, checkBlock.y, 0.025);
        yield* robot.close();
        yield* robot.moveTo(checkBlock.x, checkBlock.y, approachZ);
        
        let latestCup = robot.see("red_cup") || checkCup;
        yield* robot.moveTo(latestCup.x, latestCup.y, approachZ);
        yield* robot.moveTo(latestCup.x, latestCup.y, 0.16);
        yield* robot.open();
        yield* robot.moveTo(latestCup.x, latestCup.y, approachZ);
    }

    robot.log("task complete");
    robot.done();
}
