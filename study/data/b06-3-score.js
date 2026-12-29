function* program(robot) {
    robot.log("Starting highly robust block-stacking task.");

    // Helper for safe movement avoiding the vase
    function* safeMove(x, y, z) {
        const vase = robot.see("glass_vase");
        if (vase) {
            const tip = robot.tip();
            const currentZ = tip ? tip.z : 0.23;
            const safeZ = Math.max(currentZ, 0.28, z);
            
            // Check if path comes close to the vase (vase radius ~0.026 + safety margin)
            const dist = Math.hypot(x - vase.x, y - vase.y);
            if (dist < 0.12) {
                yield* robot.moveTo(x, y, safeZ);
            }
        }
        yield* robot.moveTo(x, y, z);
    }

    for (let attempt = 0; attempt < 8; attempt++) {
        yield* robot.open();

        // 1. Locate objects
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");

        if (!block || !cup) {
            robot.log("Cannot see block or cup, searching...");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // 2. Approach and grasp block
        robot.log(`Approaching block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        yield* safeMove(block.x, block.y, 0.2);
        yield* robot.moveTo(block.x, block.y, block.z + 0.015);
        yield* robot.close();

        // Lift block safely
        yield* safeMove(block.x, block.y, 0.25);

        // 3. Verify slip: check if block is actually still detected and near the fingertips
        const checkBlock = robot.see("blue_block");
        const tip = robot.tip();
        if (!checkBlock || !tip || Math.hypot(checkBlock.x - tip.x, checkBlock.y - tip.y) > 0.05) {
            robot.log("Block slipped from fingers during lift! Retrying...");
            yield* robot.open();
            continue;
        }

        // 4. Continuously track cup (in case someone moves it during the job)
        const currentCup = robot.see("red_cup");
        if (!currentCup) {
            robot.log("Lost sight of cup!");
            yield* robot.open();
            yield* safeMove(0.4, 0, 0.25);
            continue;
        }

        // 5. Move above the cup
        robot.log(`Moving to cup at (${currentCup.x.toFixed(2)}, ${currentCup.y.toFixed(2)})`);
        yield* safeMove(currentCup.x, currentCup.y, 0.25);

        // Re-check cup position right before placing in case it was moved just now
        const finalCupTarget = robot.see("red_cup") || currentCup;

        // 6. Lower onto the cup (Cup is 10cm tall, block is 4.4cm cube. Top of cup is ~0.10. Place center at ~0.13)
        yield* robot.moveTo(finalCupTarget.x, finalCupTarget.y, 0.13);
        yield* robot.open();

        // Retreat slightly so we don't disturb the stack
        yield* robot.moveTo(finalCupTarget.x, finalCupTarget.y, 0.25);

        // Brief pause for physics to settle
        yield* robot.moveTo(finalCupTarget.x, finalCupTarget.y, 0.25);

        // 7. STRICT Verification: Ensure block is actually resting on top of the cup and NOT fallen/knocked off.
        const verifyBlock = robot.see("blue_block");
        const verifyCup = robot.see("red_cup");

        if (verifyBlock && verifyCup) {
            const dx = Math.abs(verifyBlock.x - verifyCup.x);
            const dy = Math.abs(verifyBlock.y - verifyCup.y);
            const dz = verifyBlock.z;

            // Cup is at z=0 to 0.10. Block stacked on top should have center around z = 0.10 + (4.4/2) = 0.122.
            // Strict check: dx/dy well aligned, and z must be strictly above the cup top (>0.10) and below 0.16.
            if (dx < 0.05 && dy < 0.05 && dz > 0.10 && dz < 0.16) {
                robot.log("task complete");
                robot.done();
                return;
            } else {
                robot.log(`Verification failed (dx:${dx.toFixed(2)}, dy:${dy.toFixed(2)}, dz:${dz.toFixed(2)}). Retrying...`);
            }
        } else {
            robot.log("Verification failed: lost sight of objects. Retrying...");
        }
    }

    robot.log("Exceeded maximum attempts.");
}
