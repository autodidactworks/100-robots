function* program(robot) {
    robot.log("Starting robust block-stacking task.");

    // Helper function for safe intermediate movements to avoid knocking over the vase
    function* safeMove(x, y, z) {
        const vase = robot.see("glass_vase");
        if (vase) {
            // If the path crosses too close to the vase, lift higher first
            const tip = robot.tip();
            const currentZ = tip ? tip.z : 0.23;
            const safeZ = Math.max(currentZ, 0.25, z);
            
            // Check if line from current to target passes near vase (radius ~10cm clearance)
            const dist = Math.hypot(x - vase.x, y - vase.y);
            if (dist < 0.15) {
                // Move away/up first
                yield* robot.moveTo(x, y, safeZ);
            }
        }
        yield* robot.moveTo(x, y, z);
    }

    // Main execution loop with retries for slips or moved objects
    for (let attempt = 0; attempt < 5; attempt++) {
        yield* robot.open();

        // 1. Locate objects
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");

        if (!block || !cup) {
            robot.log("Cannot see block or cup, searching...");
            yield* robot.moveTo(0.4, 0, 0.25);
            continue;
        }

        // 2. Approach and grasp block
        robot.log(`Approaching block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        yield* safeMove(block.x, block.y, block.z + 0.15);
        yield* robot.moveTo(block.x, block.y, block.z + 0.015);
        yield* robot.close();

        // Small pause/movement to settle grip, check if we actually caught it
        yield* robot.moveTo(block.x, block.y, block.z + 0.05);
        
        const tipAfterGrasp = robot.tip();
        // If fingertips are too wide apart or high without holding, might have slipped, 
        // but we can also just verify after lifting.
        yield* safeMove(block.x, block.y, 0.25);

        // 3. Re-check cup position (in case someone moved it)
        const currentCup = robot.see("red_cup");
        if (!currentCup) {
            robot.log("Lost sight of cup during move!");
            yield* safeMove(0.4, 0, 0.25);
            continue;
        }

        // 4. Move above the cup
        robot.log(`Moving to cup at (${currentCup.x.toFixed(2)}, ${currentCup.y.toFixed(2)})`);
        yield* safeMove(currentCup.x, currentCup.y, 0.25);

        // 5. Lower onto the cup (Cup is 10cm tall, top is ~0.10. Block is 4.4cm cube.)
        // Place gently on top around z = 0.12 - 0.13
        yield* robot.moveTo(currentCup.x, currentCup.y, 0.13);
        yield* robot.open();

        // 6. Retreat and verify
        yield* robot.moveTo(currentCup.x, currentCup.y, 0.25);

        // Final verification: check if block is successfully stacked on the cup
        const finalBlock = robot.see("blue_block");
        const finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            // Check if block is roughly above the cup and higher than the cup top (>0.10)
            const dx = Math.abs(finalBlock.x - finalCup.x);
            const dy = Math.abs(finalBlock.y - finalCup.y);
            const dz = finalBlock.z;

            if (dx < 0.06 && dy < 0.06 && dz > 0.09) {
                robot.log("task complete");
                robot.done();
                return;
            } else {
                robot.log("Verification failed: block not correctly stacked, retrying...");
            }
        } else {
            robot.log("Verification failed: lost objects, retrying...");
        }
    }

    robot.log("Exceeded maximum attempts.");
}
