function* program(robot) {
    robot.log("Starting highly robust stacking task with obstacle avoidance and dynamic verification.");

    const hoverZ = 0.22;
    const graspZ = 0.035; // Center of 4.4cm cube is ~0.022
    const safeTransitZ = 0.26;

    // Helper to check if the blue block is actually successfully stacked on the cup
    function verifySuccess() {
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        if (!block || !cup) return false;

        let dx = block.x - cup.x;
        let dy = block.y - cup.y;
        let distXY = Math.sqrt(dx * dx + dy * dy);

        // Cup width is ~6.2cm (radius ~3.1cm), block is 4.4cm wide.
        let isCentered = distXY < 0.04;
        let isHighUp = block.z > 0.09 && block.z < 0.16;

        return isCentered && isHighUp;
    }

    // Helper to safely move in XY while maintaining a high Z (avoids vase/cup collisions)
    function* safeMoveToXY(targetX, targetY, transitZ) {
        let tip = robot.tip();
        // If we are too low, lift up first
        if (tip.z < transitZ - 0.02) {
            yield* robot.moveTo(tip.x, tip.y, transitZ);
        }
        // Move horizontally
        yield* robot.moveTo(targetX, targetY, transitZ);
    }

    // Try up to 3 attempts to account for slips or moved objects
    for (let attempt = 0; attempt < 3; attempt++) {
        robot.log(`Attempt ${attempt + 1} to pick and stack.`);

        // 1. Open gripper and locate objects freshly
        yield* robot.open();

        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Error: Missing blue_block or red_cup.");
            continue;
        }

        // 2. Approach and grab the block safely (avoiding vase if nearby)
        yield* safeMoveToXY(block.x, block.y, safeTransitZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, safeTransitZ);

        // Verify we actually picked up the block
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

        // 4. Move safely above the cup (using safe transit to avoid knocking over vase or cup)
        yield* safeMoveToXY(cup.x, cup.y, safeTransitZ);

        // Re-locate cup again just before placing to ensure high precision against moving cups
        cup = robot.see("red_cup");
        if (!cup) {
            cup = { x: 0.4, y: 0.0 };
        }

        // Cup is 10 cm tall (z=0.10). Block is 4.4 cm cube.
        const stackZ = 0.135;
        yield* robot.moveTo(cup.x, cup.y, stackZ);

        // Release block
        yield* robot.open();

        // Retreat upward safely before checking
        yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

        // 5. Verify if the stack is successful
        // Wait a tiny moment implicitly via subsequent sees or checks, then verify
        if (verifySuccess()) {
            robot.log("task complete");
            robot.done();
            return;
        } else {
            robot.log("Verification failed: Block not correctly stacked or slipped during placement. Retrying...");
        }
    }

    // Final fallback check just in case verification was borderline
    if (verifySuccess()) {
        robot.log("task complete");
        robot.done();
        return;
    }

    robot.log("Error: Failed to successfully stack after multiple attempts.");
}
