function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper function to check if the blue block is actually successfully stacked on the red cup
    function verifySuccess(block, cup) {
        if (!block || !cup) return false;
        // Cup is at some (x, y) with z ~ 0.05 (half of 10cm height). Top of cup is around z = 0.10.
        // Block is 4.4cm cube, so when stacked on top, its center z should be around 0.10 + 0.022 = 0.122.
        let xyDist = Math.hypot(block.x - cup.x, block.y - cup.y);
        let zDiff = block.z - cup.z; // block.z should be higher than cup.z by about 0.05 to 0.09
        
        // Success criteria: block is horizontally close to cup center (within 3cm) AND sits above it (z difference ~0.05 to 0.10)
        return xyDist < 0.03 && zDiff > 0.04 && zDiff < 0.12;
    }

    // Main loop to retry if slip/movement happens, up to 3 attempts
    for (let attempt = 1; attempt <= 3; attempt++) {
        robot.log(`Attempt ${attempt} starting.`);
        yield* robot.open();

        // 1. Locate objects fresh on every attempt (handles cup moving)
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Error: Could not find blue block or red cup.");
            continue;
        }

        // Check if already successfully stacked
        if (verifySuccess(block, cup)) {
            robot.log("Block is already successfully stacked on the cup!");
            robot.done();
            return;
        }

        let hoverZ = 0.16;
        let graspZ = 0.035;

        // 2. Move above blue block with obstacle avoidance for vase
        robot.log("Moving above blue block.");
        if (vase) {
            // Simple waypoint to avoid hitting the vase if it's in the direct path
            let midX = (0.4 + block.x) / 2;
            let midY = (0 + block.y) / 2;
            if (Math.hypot(vase.x - midX, vase.y - midY) < 0.15) {
                let detourY = vase.y > 0 ? vase.y - 0.22 : vase.y + 0.22;
                yield* robot.moveTo(block.x, detourY, hoverZ);
            }
        }
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // 3. Lower and grab
        robot.log("Lowering to blue block.");
        yield* robot.moveTo(block.x, block.y, graspZ);

        robot.log("Closing gripper.");
        yield* robot.close();

        // Verify if block was actually picked up by checking tip vs block z, or just lift and check
        robot.log("Lifting blue block.");
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Check if block is actually in hand (tip z should be high and block should have moved up with tip)
        let tip = robot.tip();
        block = robot.see("blue_block");
        if (!block || block.z < 0.08) {
            robot.log("Slip detected! Block is not in hand. Retrying...");
            yield* robot.open();
            continue; // Retry loop
        }

        // 4. Re-locate cup right before placing (handles moving cup)
        cup = robot.see("red_cup");
        if (!cup) {
            cup = { x: 0.4, y: 0, z: 0.05 };
        }

        robot.log("Moving above red cup.");
        // Check collision path with vase towards cup
        if (vase) {
            let midX = (block.x + cup.x) / 2;
            let midY = (block.y + cup.y) / 2;
            if (Math.hypot(vase.x - midX, vase.y - midY) < 0.15) {
                let detourY = vase.y > 0 ? vase.y - 0.22 : vase.y + 0.22;
                yield* robot.moveTo(cup.x, detourY, hoverZ);
            }
        }
        yield* robot.moveTo(cup.x, cup.y, hoverZ);

        // 5. Lower onto cup carefully (cup top is around z = 0.10, block center when placed is ~0.12)
        // Lower to a safe stacking height
        let stackZ = 0.15;
        robot.log("Lowering block onto red cup.");
        yield* robot.moveTo(cup.x, cup.y, stackZ);

        // 6. Open gripper to release
        robot.log("Opening gripper.");
        yield* robot.open();

        // 7. Retreat safely
        robot.log("Retreating arm.");
        yield* robot.moveTo(cup.x, cup.y, hoverZ);

        // 8. Final Verification
        // Wait a moment/check positions
        block = robot.see("blue_block");
        cup = robot.see("red_cup");

        if (verifySuccess(block, cup)) {
            robot.log("task complete");
            robot.done();
            return;
        } else {
            robot.log("Verification failed: Block is not correctly stacked on the cup. Retrying...");
        }
    }

    robot.log("Error: Failed to stack block after multiple attempts.");
}
