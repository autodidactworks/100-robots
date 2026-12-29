function* program(robot) {
    robot.log("Starting highly robust stacking task.");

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

        // Safety check: Avoid hitting the glass vase if it's close
        if (vase) {
            let distVase = Math.hypot(block.x - vase.x, block.y - vase.y);
            if (distVase < 0.12) {
                robot.log("Block too close to vase, skipping to avoid knocking it over.");
                continue;
            }
        }

        // 3. Approach block safely from above
        yield* robot.moveTo(block.x, block.y, block.z + 0.12);
        yield* robot.moveTo(block.x, block.y, block.z + 0.015);

        // 4. Close gripper to grab block
        yield* robot.close();

        // 5. Lift block very slowly/safely to prevent slipping, test grip
        yield* robot.moveTo(block.x, block.y, block.z + 0.08);

        // Verify grip: Check if blue_block is near the fingertip
        const checkBlock = robot.see("blue_block");
        const currentTip = robot.tip();

        if (!checkBlock || Math.hypot(checkBlock.x - currentTip.x, checkBlock.y - currentTip.y) > 0.05) {
            robot.log("Failed to grasp block or dropped it immediately. Retrying...");
            yield* robot.open();
            continue;
        }

        // Lift higher to safe travel height
        yield* robot.moveTo(currentTip.x, currentTip.y, 0.25);

        // 6. Re-locate cup dynamically right before moving towards it (handles cup movement)
        const freshCup = robot.see("red_cup");
        const freshVase = robot.see("glass_vase");
        if (!freshCup) {
            robot.log("Lost cup position! Aborting attempt.");
            yield* robot.open();
            continue;
        }

        // Safety check for vase along the travel path
        if (freshVase) {
            // Check line from current position to cup
            let midX = (currentTip.x + freshCup.x) / 2;
            let midY = (currentTip.y + freshCup.y) / 2;
            if (Math.hypot(midX - freshVase.x, midY - freshVase.y) < 0.12) {
                robot.log("Path too close to vase! Aborting attempt.");
                yield* robot.open();
                continue;
            }
        }

        robot.log(`Cup found at (${freshCup.x.toFixed(2)}, ${freshCup.y.toFixed(2)})`);

        // 7. Move above cup at safe height (0.25m) to avoid knocking over the cup
        yield* robot.moveTo(freshCup.x, freshCup.y, 0.25);

        // Final cup position re-check to be extremely accurate
        const finalCupCheck = robot.see("red_cup") || freshCup;

        // 8. Re-verify we still hold the block before descending onto the cup
        const prePlaceBlock = robot.see("blue_block");
        const prePlaceTip = robot.tip();
        if (!prePlaceBlock || Math.hypot(prePlaceBlock.x - prePlaceTip.x, prePlaceBlock.y - prePlaceTip.y) > 0.06) {
            robot.log("Block slipped out on the way! Aborting attempt.");
            yield* robot.open();
            continue;
        }

        // 9. Descend carefully to place block on top of cup
        // Cup is at z=0.05, height 10cm -> top is z = 0.10. Block is 4.4cm cube.
        // Place gently at z = 0.13 to ensure it rests on the cup without slamming.
        yield* robot.moveTo(finalCupCheck.x, finalCupCheck.y, 0.13);

        // 10. Open gripper to release block
        yield* robot.open();

        // 11. Retreat straight up safely BEFORE verifying, so gripper clears the area
        yield* robot.moveTo(finalCupCheck.x, finalCupCheck.y, 0.25);

        // 12. Verify final state: check if block is successfully stacked on the cup
        let endBlock = robot.see("blue_block");
        let endCup = robot.see("red_cup");

        if (endBlock && endCup) {
            let horizontalDist = Math.hypot(endBlock.x - endCup.x, endBlock.y - endCup.y);
            // Block should be close to cup centre horizontally, and resting on top (z > 0.08)
            if (horizontalDist < 0.07 && endBlock.z > 0.08) {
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
