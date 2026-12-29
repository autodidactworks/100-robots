function* program(robot) {
    robot.log("Starting robust stacking task: blue block on red cup.");

    const hoverZ = 0.20;
    const graspZ = 0.035; // Center of 4.4cm cube is ~0.022, but let's ensure firm contact
    const safeTransitZ = 0.25;

    // Helper to check if the blue block is actually successfully stacked on the cup
    function verifySuccess() {
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        if (!block || !cup) return false;

        let dx = block.x - cup.x;
        let dy = block.y - cup.y;
        let distXY = Math.sqrt(dx * dx + dy * dy);

        // Cup width is ~6.2cm (radius ~3.1cm), block is 4.4cm wide.
        // If block center is within ~3cm of cup center, and block z is near cup top (~0.10 + ~0.022 = ~0.12)
        let isCentered = distXY < 0.04;
        let isHighUp = block.z > 0.09 && block.z < 0.16;

        return isCentered && isHighUp;
    }

    // Try up to 3 attempts to account for slips or moved objects
    for (let attempt = 0; attempt < 3; attempt++) {
        robot.log(`Attempt ${attempt + 1} to pick and stack.`);

        // 1. Open gripper and locate objects freshly
        yield* robot.open();

        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");

        if (!block || !cup) {
            robot.log("Error: Missing blue_block or red_cup.");
            continue;
        }

        // 2. Approach and grab the block
        yield* robot.moveTo(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify we actually picked up the block (z should be significantly higher than table)
        let currentTip = robot.tip();
        let currentBlock = robot.see("blue_block");
        if (!currentBlock || currentBlock.z < 0.06) {
            robot.log("Slip detected: Block was not lifted. Retrying...");
            yield* robot.open();
            continue;
        }

        // 3. Re-locate cup in case it moved while we were grabbing the block
        cup = robot.see("red_cup");
        if (!cup) {
            cup = { x: 0.4, y: 0.0 }; // Fallback position
        }

        // 4. Move safely above the cup
        yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

        // Re-locate cup again just before placing to ensure high precision
        cup = robot.see("red_cup");
        if (!cup) {
            cup = { x: 0.4, y: 0.0 };
        }

        // Cup is 10 cm tall (z=0.10). Block is 4.4 cm cube (center at ~0.022 above cup top).
        // Target Z for block center when resting on cup: 0.10 + 0.022 = 0.122.
        // Lower slightly more to ensure release onto the surface.
        const stackZ = 0.13;
        yield* robot.moveTo(cup.x, cup.y, stackZ);

        // Release block
        yield* robot.open();

        // Retreat upward safely before checking
        yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

        // 5. Verify if the stack is successful
        if (verifySuccess()) {
            robot.log("task complete");
            robot.done();
            return;
        } else {
            robot.log("Verification failed: Block not correctly stacked. Retrying...");
        }
    }

    robot.log("Error: Failed to successfully stack after multiple attempts.");
}
