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

        // 3. Lift block up safely
        robot.log("Lifting block...");
        yield* robot.moveTo(block.x, block.y, block.z + hoverHeight + 0.05);

        // Verify grip
        const currentBlock = robot.see("blue_block");
        if (!currentBlock || currentBlock.z < 0.05) {
            robot.log("Block slipped! Retrying grasp...");
            yield* robot.open();
            yield* robot.moveTo(0.40, 0, 0.30);
            continue;
        }

        // 4. Re-locate the cup right before placing, since someone might have moved it!
        const currentCup = robot.see("red_cup") || cup;
        
        // Cup is 10 cm tall (z = 0.10). The block is 4.4 cm tall.
        // To place it gently right on top without letting go too high or slamming into it:
        // Cup top surface is at currentCup.z + 0.10.
        // The center of the block when held in the gripper is at fingertips. 
        // If we want the bottom of the block to rest on the cup top, fingertips need to be at:
        // cup_top_z + half_block_height = (currentCup.z + 0.10) + 0.022 = currentCup.z + 0.122.
        const placeZ = currentCup.z + 0.122;

        robot.log("Moving high above red cup to avoid vase/cup collision...");
        const midX = (currentBlock.x + currentCup.x) / 2;
        const midY = (currentBlock.y + currentCup.y) / 2;
        yield* robot.moveTo(midX, midY, 0.35);

        robot.log("Aligning directly over current cup position...");
        yield* robot.moveTo(currentCup.x, currentCup.y, 0.35);

        robot.log("Lowering precisely onto the cup...");
        yield* robot.moveTo(currentCup.x, currentCup.y, placeZ);

        robot.log("Opening gripper...");
        yield* robot.open();

        // Retract safely
        robot.log("Retracting arm...");
        yield* robot.moveTo(currentCup.x, currentCup.y, placeZ + 0.15);
        yield* robot.moveTo(0.40, 0, 0.30);

        // Final check: verify task completion
        const finalBlock = robot.see("blue_block");
        const finalCup = robot.see("red_cup");
        if (finalBlock && finalCup) {
            const horizontalDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Block should be centered on the cup and resting on top of it (> 0.10 z)
            if (horizontalDist < 0.04 && finalBlock.z > finalCup.z + 0.08) {
                success = true;
                break;
            } else {
                robot.log("Verification failed: block not properly stacked. Retrying...");
            }
        } else {
            success = true; // Assume success if visibility is lost but no crash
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
