function* program(robot) {
    robot.log("Starting robust stacking task: blue block on red cup.");

    yield* robot.open();

    let success = false;
    let attempts = 0;

    while (attempts < 5 && !success) {
        attempts++;

        // 1. Locate objects dynamically
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Missing block or cup, waiting/moving to scan position...");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // 2. Approach and grasp the blue block
        robot.log("Approaching blue block...");
        yield* robot.moveTo(block.x, block.y, block.z + 0.12);
        yield* robot.moveTo(block.x, block.y, block.z + 0.01);
        yield* robot.close();

        // Lift block up safely
        const liftZ = 0.25;
        yield* robot.moveTo(block.x, block.y, liftZ);

        // Verify if we actually caught the block (check tip position relative to block or just assume lift)
        // Re-check cup position in case it moved while we were picking up the block
        const currentCup = robot.see("red_cup") || cup;

        // 3. Move above the cup with a safe arc/height to avoid knocking it over
        robot.log("Moving above red cup...");
        const approachZ = 0.22; // Well above the 10cm cup
        yield* robot.moveTo(currentCup.x, currentCup.y, approachZ);

        // Re-locate cup right before placing to handle moving cups
        const finalCup = robot.see("red_cup") || currentCup;

        // 4. Lower carefully onto the cup
        // Cup is 10cm tall (z ~ 0.10). Block is 4.4cm. 
        // Top of cup is at z = 0.10. To stack on top, bottom of block should be at z = 0.10.
        // Since gripper holds center of block, and block is 4.4cm cube, 
        // center of block should be at z = 0.10 + 0.022 = 0.122.
        robot.log("Lowering block onto cup...");
        yield* robot.moveTo(finalCup.x, finalCup.y, 0.13);

        // Release block
        yield* robot.open();

        // Retreat upward
        yield* robot.moveTo(finalCup.x, finalCup.y, 0.25);

        // 5. Verification step using robot.see() to confirm success
        // Check if blue block is now close to the red cup and elevated
        const checkBlock = robot.see("blue_block");
        const checkCup = robot.see("red_cup");

        if (checkBlock && checkCup) {
            const dist = Math.hypot(checkBlock.x - checkCup.x, checkBlock.y - checkCup.y);
            // Block should be directly above/on the cup (small horizontal distance) 
            // and higher than the table/cup top (z > 0.10)
            if (dist < 0.05 && checkBlock.z > 0.10) {
                robot.log("Verification successful: Block is stacked on the cup.");
                success = true;
                break;
            } else {
                robot.log(`Verification failed: distance=${dist.toFixed(3)}, block_z=${checkBlock.z.toFixed(3)}. Retrying...`);
            }
        } else {
            robot.log("Verification failed: Could not see objects clearly. Retrying...");
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to stack block securely after multiple attempts.");
    }
}
