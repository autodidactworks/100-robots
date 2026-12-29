function* program(robot) {
    robot.log("Starting robust block-stacking task.");

    // Helper function to check if the block is securely in the gripper.
    // When the gripper closes on a 4.4cm block, the tip Z or gripper width indicates success.
    // Since we only have robot.tip(), we can check if the tip is holding the block at the expected height.
    function isHoldingBlock(block) {
        let tip = robot.tip();
        // If the tip is significantly lower or higher than expected while closed, or if we re-see the block close to the tip.
        let currentBlock = robot.see("blue_block");
        if (!currentBlock) return false;
        // Check distance between tip and block center
        let dx = tip.x - currentBlock.x;
        let dy = tip.y - currentBlock.y;
        let dz = tip.z - currentBlock.z;
        let dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
        // If block is close to fingertips, we have it.
        return dist < 0.08;
    }

    // Try up to 3 times to pick up and stack, handling slips and moving cups.
    let maxAttempts = 3;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`Attempt ${attempt} to grasp blue block.`);
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Cannot see blue block.");
            continue;
        }

        let hoverZ = 0.18;
        let graspZ = 0.025; // Center of 4.4cm cube is at z=0.022, fingers reach around it.

        // Approach above block
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Update block position dynamically in case it moved
        block = robot.see("blue_block") || block;
        yield* robot.moveTo(block.x, block.y, graspZ);

        // Close gripper
        yield* robot.close();
        // Wait a moment for physics/grip to settle by doing a small micro-move or just checking
        yield* robot.moveTo(block.x, block.y, graspZ);

        // Verify grip
        if (!isHoldingBlock(block)) {
            robot.log("Grip failed, block slipped or missed. Retrying...");
            yield* robot.open();
            yield* robot.moveTo(block.x, block.y, hoverZ);
            continue;
        }

        robot.log("Grip successful. Lifting block.");
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Double check we are still holding it after lift
        if (!isHoldingBlock(block)) {
            robot.log("Lost block during lift. Retrying...");
            continue;
        }

        // Now find the red cup dynamically (it might have moved!)
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost red cup! Searching fallback position.");
            cup = { x: 0.4, y: 0, z: 0 };
        }

        robot.log(`Targeting red cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}).`);

        // Check for vase to avoid knocking it over
        let vase = robot.see("glass_vase");
        if (vase) {
            // If vase is between current position and cup, route around it
            let midY = (block.y + cup.y) / 2;
            if (Math.abs(vase.y - midY) < 0.12 && Math.abs(vase.x - (block.x + cup.x)/2) < 0.15) {
                let safeY = vase.y > 0 ? vase.y - 0.22 : vase.y + 0.22;
                robot.log("Vase in the way, routing via safe waypoint.");
                yield* robot.moveTo(cup.x, safeY, hoverZ);
            }
        }

        // Re-locate cup right before placing, in case someone moved it during transit
        let finalCup = robot.see("red_cup") || cup;

        // Move above cup
        yield* robot.moveTo(finalCup.x, finalCup.y, hoverZ);

        // Cup height is 10cm (z = 0.10). Block height is 4.4cm. Stack top is around z = 0.145.
        let stackZ = 0.155;
        yield* robot.moveTo(finalCup.x, finalCup.y, stackZ);

        // Release block
        yield* robot.open();

        // Retreat safely
        yield* robot.moveTo(finalCup.x, finalCup.y, hoverZ);

        // Verify success: Check if blue block is now sitting on top of the red cup
        let checkBlock = robot.see("blue_block");
        let checkCup = robot.see("red_cup");

        if (checkBlock && checkCup) {
            // Stacked successfully if block Z is high (around cup height + half block height ~ 0.12-0.16)
            // and close to cup XY coordinates.
            let xyDist = Math.hypot(checkBlock.x - checkCup.x, checkBlock.y - checkCup.y);
            if (checkBlock.z > 0.10 && xyDist < 0.06) {
                robot.log("task complete");
                success = true;
                robot.done();
                return;
            }
        }

        robot.log("Verification failed: Block not correctly stacked on cup. Retrying...");
    }

    if (!success) {
        robot.log("Failed to complete task within attempt limit.");
    }
}
