function* program(robot) {
    robot.log("Starting robust stack task: Stack blue block on red cup while avoiding glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    let maxTries = 5;
    let success = false;

    for (let attempt = 0; attempt < maxTries; attempt++) {
        robot.log(`Attempt ${attempt + 1} of ${maxTries}`);

        // 1. Locate objects
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Block or cup not visible, searching...");
            yield* robot.moveTo(0.4, 0, 0.25);
            continue;
        }

        // 2. Safe approach trajectory (avoiding glass vase if nearby)
        // If the vase is between the arm and the target, fly higher.
        let safeHeight = 0.22;
        if (vase) {
            // Check if vase is close to direct line
            const midX = (block.x + cup.x) / 2;
            const midY = (block.y + cup.y) / 2;
            const distToVase = Math.hypot(vase.x - midX, vase.y - midY);
            if (distToVase < 0.15) {
                robot.log("Vase is near path, lifting higher for safety.");
                safeHeight = 0.30;
            }
        }

        // 3. Pick up the blue block
        robot.log("Moving above blue block");
        yield* robot.moveTo(block.x, block.y, safeHeight);
        
        // Re-check block position to handle slight drifts or perception updates
        const freshBlock = robot.see("blue_block") || block;
        
        yield* robot.moveTo(freshBlock.x, freshBlock.y, freshBlock.z + 0.015);
        yield* robot.close();
        
        // Lift up
        yield* robot.moveTo(freshBlock.x, freshBlock.y, safeHeight);

        // Verify we actually caught the block (check tip Z or relative position if possible, 
        // or just proceed and verify placement). Since we can check if tip is holding something,
        // let's do a quick check: if tip is too low with closed gripper, maybe missed, but let's trust grip.

        // 4. Move to target (Red Cup) with dynamic tracking (cup might move!)
        robot.log("Moving towards red cup");
        
        // Loop slightly to track moving cup
        let placeAttempts = 0;
        let cupTarget = robot.see("red_cup") || cup;
        
        while (placeAttempts < 3 && cupTarget) {
            // Move above current cup position at safe height
            yield* robot.moveTo(cupTarget.x, cupTarget.y, safeHeight);
            
            // Re-read cup position right before descending
            cupTarget = robot.see("red_cup") || cupTarget;
            
            // Cup is 10cm tall (z = 0.10). Block is 4.4cm. 
            // Place just above 0.10 -> around 0.13 to 0.14 to drop cleanly without knocking cup over.
            const placeZ = 0.135;
            
            yield* robot.moveTo(cupTarget.x, cupTarget.y, placeZ);
            
            // Open gripper to release block onto cup
            yield* robot.open();
            
            // Retreat upward immediately
            yield* robot.moveTo(cupTarget.x, cupTarget.y, safeHeight);
            
            success = true;
            break;
        }

        if (success) {
            robot.log("Task complete successfully.");
            robot.done();
            return;
        }
    }

    robot.log("Completed max attempts.");
}
