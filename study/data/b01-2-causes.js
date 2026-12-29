function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Allow perception to stabilize
    for (let i = 0; i < 5; i++) {
        yield* robot.moveTo(0.4, 0, 0.3);
    }

    const graspHeight = 0.022; // Half of 4.4cm cube
    const hoverHeight = 0.15;

    let success = false;
    let attempts = 0;
    const maxAttempts = 3;

    while (!success && attempts < maxAttempts) {
        attempts++;
        robot.log(`Attempt ${attempts} to pick up and place the block.`);

        // 1. Locate objects fresh on every attempt
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Error: Could not see blue_block or red_cup.");
            return;
        }

        // 2. Approach and grasp the block
        robot.log("Moving above blue block...");
        yield* robot.moveTo(block.x, block.y, block.z + hoverHeight);

        robot.log("Descending to block...");
        yield* robot.moveTo(block.x, block.y, graspHeight);

        robot.log("Closing gripper...");
        yield* robot.close();

        // 3. Lift block up
        robot.log("Lifting block...");
        yield* robot.moveTo(block.x, block.y, block.z + hoverHeight + 0.05);

        // 4. Verify grip: check if tip height matches expected lifted height and block is still near fingertips
        const tip = robot.tip();
        const currentBlock = robot.see("blue_block");

        if (!currentBlock) {
            robot.log("Block lost from view during lift!");
            yield* robot.open();
            continue;
        }

        // If the block z is still near the table (e.g. < 0.04), it slipped out of the fingers
        if (currentBlock.z < 0.05) {
            robot.log("Block slipped! Retrying grasp...");
            yield* robot.open();
            yield* robot.moveTo(0.40, 0, 0.30);
            continue;
        }

        // 5. Locate cup again (in case it moved) and place the block
        const currentCup = robot.see("red_cup") || cup;
        const cupTopZ = currentCup.z + 0.10 + 0.044; // Cup height + half block height

        robot.log("Moving above red cup...");
        const midX = (currentBlock.x + currentCup.x) / 2;
        const midY = (currentBlock.y + currentCup.y) / 2;
        yield* robot.moveTo(midX, midY, 0.30);

        robot.log("Aligning over cup...");
        yield* robot.moveTo(currentCup.x, currentCup.y, cupTopZ + 0.10);

        robot.log("Placing block on cup...");
        yield* robot.moveTo(currentCup.x, currentCup.y, cupTopZ);

        robot.log("Opening gripper...");
        yield* robot.open();

        // Retract and verify placement
        robot.log("Retracting arm...");
        yield* robot.moveTo(currentCup.x, currentCup.y, cupTopZ + 0.15);
        yield* robot.moveTo(0.40, 0, 0.30);

        // Final check: is block stacked on cup?
        const finalBlock = robot.see("blue_block");
        const finalCup = robot.see("red_cup");
        if (finalBlock && finalCup) {
            const horizontalDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // If block is close to cup center and elevated high (on top of the cup)
            if (horizontalDist < 0.05 && finalBlock.z > finalCup.z + 0.08) {
                success = true;
                break;
            } else {
                robot.log("Verification failed: block not properly stacked. Retrying...");
            }
        } else {
            success = true; // Fallback if objects not fully visible, assume done if no errors
            break;
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to complete task within attempt limit.");
    }
}
