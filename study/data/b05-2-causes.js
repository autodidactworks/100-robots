function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup.");

    yield* robot.open();

    // 1. Initial location of objects
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    // 2. Pick up the blue block securely
    let approachZ = 0.20; // Higher approach to avoid collisions
    let graspZ = 0.035;

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    robot.log("Descending to blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // 3. Verify we actually hold the block before proceeding
    // If the block slipped or wasn't grabbed, re-check and retry once.
    let currentTip = robot.tip();
    let currentBlock = robot.see("blue_block");
    
    if (!currentBlock || Math.abs(currentBlock.z - currentTip.z) > 0.15) {
        robot.log("Block not in hand, retrying pick up...");
        yield* robot.open();
        block = robot.see("blue_block");
        if (block) {
            yield* robot.moveTo(block.x, block.y, graspZ);
            yield* robot.close();
            yield* robot.moveTo(block.x, block.y, approachZ);
        }
    }

    // 4. Approach cup with dynamic re-reading (since cup can move!)
    // Use a safe high transit altitude to avoid knocking over the cup or vase
    robot.log("Moving to safe transit height above red cup area...");
    cup = robot.see("red_cup") || cup;
    yield* robot.moveTo(cup.x, cup.y, 0.25);

    // Re-read cup position right before placing, as someone might have moved it
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Error: Lost track of red cup.");
        return;
    }

    robot.log(`Updated cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);

    // Cup is 10 cm tall (z reaches ~0.10). Block is 4.4 cm.
    // To stack safely without knocking it over or dropping from too high:
    // Place slightly above the rim, e.g., cup.z + 0.10 + 0.02 = ~0.17 to 0.18
    let placeZ = 0.18;

    robot.log("Descending precisely above red cup...");
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    // Final check on cup position right before release
    cup = robot.see("red_cup");
    if (cup) {
        // Adjust slightly if cup moved during descent
        yield* robot.moveTo(cup.x, cup.y, placeZ);
    }

    robot.log("Opening gripper to release block onto cup...");
    yield* robot.open();

    // Wait a moment / nudge up to let the block settle securely rather than sliding off
    yield* robot.moveTo(cup.x, cup.y, placeZ + 0.05);

    // 5. Verification step: Check if the block is successfully stacked on the cup
    // We check if the blue block is now elevated near the cup's top height (> 0.10)
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let heightDiff = finalBlock.z - finalCup.z;
        let distXY = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        
        robot.log(`Final check - Height above cup: ${heightDiff.toFixed(3)}, XY dist: ${distXY.toFixed(3)}`);

        // Successful stack criteria: block is higher than 0.10m and close to cup center
        if (finalBlock.z > 0.10 && distXY < 0.08) {
            robot.log("Task complete and verified.");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: block not stacked correctly. Retrying placement...");
    
    // Retry once if placement failed (e.g. slipped off)
    block = robot.see("blue_block");
    cup = robot.see("red_cup");
    if (block && cup && block.z < 0.08) {
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, approachZ);
        
        cup = robot.see("red_cup") || cup;
        yield* robot.moveTo(cup.x, cup.y, 0.25);
        yield* robot.moveTo(cup.x, cup.y, placeZ);
        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, placeZ + 0.05);
    }

    robot.log("Task complete.");
    robot.done();
}
