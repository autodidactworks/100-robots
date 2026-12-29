function* program(robot) {
    robot.log("Starting robust stack task with slip and movement recovery.");

    yield* robot.open();

    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`--- Attempt ${attempt} of ${maxAttempts} ---`);

        // 1. Locate objects
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Missing block or cup, moving to overview position.");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Determine safe transit height to avoid knocking over the vase (14 cm tall)
        let safeZ = 0.25;
        if (vase) {
            // Check if vase is anywhere near the typical movement corridor
            const distVaseToDirectPath = Math.abs(vase.y); // rough heuristic if vase is near y=0
            if (distVaseToDirectPath < 0.2) {
                safeZ = 0.32; // Lift higher over vase
                robot.log("Vase detected near path, increasing clearance height.");
            }
        }

        // 2. Approach and grasp the blue block
        robot.log("Moving above blue block...");
        yield* robot.moveTo(block.x, block.y, safeZ);

        // Re-read block position in case it shifted slightly
        const currentBlock = robot.see("blue_block") || block;
        
        // Descend to grasp (block is 4.4cm cube, z center + half height = grasp mid-height)
        yield* robot.moveTo(currentBlock.x, currentBlock.y, currentBlock.z + 0.01);
        yield* robot.close();
        
        // Lift up with block
        yield* robot.moveTo(currentBlock.x, currentBlock.y, safeZ);

        // 3. SLIP CHECK: Verify we actually picked up the block.
        // If block is still visible on the table near its original position (z is low), we missed or slipped.
        let checkBlock = robot.see("blue_block");
        if (checkBlock && checkBlock.z < 0.05) {
            robot.log("Block slipped or failed to grasp! Retrying pickup...");
            yield* robot.open();
            continue;
        }

        // 4. Move to cup with dynamic tracking (handles cup moving during job)
        robot.log("Moving towards red cup with tracking...");
        
        let placed = false;
        for (let trackStep = 0; trackStep < 5; trackStep++) {
            const currentCup = robot.see("red_cup");
            if (!currentCup) {
                robot.log("Lost sight of red cup while moving!");
                break;
            }

            // Move directly above the current cup position
            yield* robot.moveTo(currentCup.x, currentCup.y, safeZ);

            // Re-check cup position right before final drop
            const finalCup = robot.see("red_cup") || currentCup;

            // Cup is 10cm tall (z = 0.10). Block is 4.4cm cube.
            // Place just above cup top (0.10 + small buffer to avoid knocking cup over).
            const placeZ = 0.135; 

            yield* robot.moveTo(finalCup.x, finalCup.y, placeZ);
            
            // Open gripper to release block onto cup
            yield* robot.open();

            // Retreat upward immediately
            yield* robot.moveTo(finalCup.x, finalCup.y, safeZ);
            
            placed = true;
            break;
        }

        if (placed) {
            robot.log("Task complete.");
            robot.done();
            return;
        }
    }

    robot.log("Failed to complete task after maximum attempts.");
}
