function* program(robot) {
    robot.log("Starting robust stacking task.");

    // Helper function to check if the block is securely held between fingertips
    // We can check if tip() is close to block's current position and fingers are closed,
    // or more reliably, check if the block's position moves with the tip, or re-sense the block.
    
    let success = false;
    let attempts = 0;

    while (attempts < 5 && !success) {
        attempts++;

        // 1. Open gripper
        yield* robot.open();

        // 2. Locate objects
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Missing block or cup, retrying...");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Check vase distance for safety if vase exists
        if (vase) {
            let distVase = Math.hypot(block.x - vase.x, block.y - vase.y);
            if (distVase < 0.1) {
                robot.log("Block too close to vase, exercising caution.");
            }
        }

        // 3. Approach block
        yield* robot.moveTo(block.x, block.y, block.z + 0.12);
        yield* robot.moveTo(block.x, block.y, block.z + 0.015);

        // 4. Close gripper
        yield* robot.close();

        // Short pause/lift slightly to test if we actually caught the block
        // Re-sense block position to see if it moved with us or still exists where expected
        yield* robot.moveTo(block.x, block.y, block.z + 0.08);

        const checkBlock = robot.see("blue_block");
        const currentTip = robot.tip();

        // If block is far from tip, we missed it or dropped it
        if (!checkBlock || Math.hypot(checkBlock.x - currentTip.x, checkBlock.y - currentTip.y) > 0.05) {
            robot.log("Failed to grasp block or dropped it immediately. Retrying...");
            yield* robot.open();
            continue;
        }

        // 5. Lift safely
        yield* robot.moveTo(currentTip.x, currentTip.y, 0.25);

        // 6. Re-locate cup dynamically (in case someone moved it!)
        const freshCup = robot.see("red_cup");
        if (!freshCup) {
            robot.log("Lost cup position! Retreating.");
            yield* robot.open();
            continue;
        }

        robot.log(`Cup found at (${freshCup.x.toFixed(2)}, ${freshCup.y.toFixed(2)})`);

        // 7. Move above cup (with clearance)
        yield* robot.moveTo(freshCup.x, freshCup.y, 0.25);

        // Re-check cup position just before descending
        const finalCupCheck = robot.see("red_cup") || freshCup;

        // 8. Descend carefully to place block on top of cup
        // Cup is at z=0.05 (centre), height 10cm -> top is around z = 0.10.
        // Block is 4.4cm cube. Centre when placed on top should be around z = 0.10 + 0.022 = 0.122.
        // Let's descend gently to z = 0.13 to release.
        yield* robot.moveTo(finalCupCheck.x, finalCupCheck.y, 0.14);

        // Verify block is still with us before opening, or check if we hit something
        const preOpenBlock = robot.see("blue_block");
        const preOpenTip = robot.tip();
        if (!preOpenBlock || Math.hypot(preOpenBlock.x - preOpenTip.x, preOpenBlock.y - preOpenTip.y) > 0.06) {
            robot.log("Block was lost on the way to the cup! Aborting attempt.");
            yield* robot.open();
            continue;
        }

        // 9. Open gripper to release block
        yield* robot.open();

        // 10. Retreat straight up safely before checking success
        yield* robot.moveTo(finalCupCheck.x, finalCupCheck.y, 0.25);

        // 11. Verify final state: check if block is now stacked on the cup
        // Let's re-read block and cup positions
        let endBlock = robot.see("blue_block");
        let endCup = robot.see("red_cup");

        if (endBlock && endCup) {
            let horizontalDist = Math.hypot(endBlock.x - endCup.x, endBlock.y - endCup.y);
            // Block should be close to cup centre horizontally, and higher up (z > 0.08)
            if (horizontalDist < 0.06 && endBlock.z > 0.08) {
                robot.log("Task complete successfully.");
                success = true;
                robot.done();
                return;
            } else {
                robot.log(`Placement check failed. Dist: ${horizontalDist.toFixed(3)}, Z: ${endBlock.z.toFixed(3)}`);
            }
        }
    }

    if (!success) {
        robot.log("Failed to complete task within retry limits.");
    }
}
