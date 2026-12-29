function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper function to check if the blue block is successfully stacked on the red cup
    function verifySuccess(block, cup) {
        if (!block || !cup) return false;
        let xyDist = Math.hypot(block.x - cup.x, block.y - cup.y);
        let zDiff = block.z - cup.z;
        // Cup is 10cm tall (z~0.05), block is 4.4cm cube. Stacked zDiff should be ~0.07-0.10.
        return xyDist < 0.04 && zDiff > 0.05 && zDiff < 0.12;
    }

    // Conservative path planner to avoid hitting the glass vase
    // Since arm moves in a straight line, if the vase is between start (x1,y1) and end (x2,y2),
    // we route via a safe intermediate waypoint.
    function* safeMoveTo(x, y, z) {
        let vase = robot.see("glass_vase");
        let tip = robot.tip();
        if (tip && vase) {
            let startX = tip.x;
            let startY = tip.y;
            
            // Calculate distance from vase to the line segment between start and destination
            let lineLength = Math.hypot(x - startX, y - startY);
            if (lineLength > 0.01) {
                // Projection of vase onto line
                let u = ((vase.x - startX) * (x - startX) + (vase.y - startY) * (y - startY)) / (lineLength * lineLength);
                u = Math.max(0, Math.min(1, u));
                let nearestX = startX + u * (x - startX);
                let nearestY = startY + u * (y - startY);
                let distToLine = Math.hypot(vase.x - nearestX, vase.y - nearestY);

                // If vase is close to our path (within 15 cm), add a detour waypoint
                if (distToLine < 0.15) {
                    // Detour around the vase in Y (or X depending on position)
                    let detourY = vase.y > 0 ? vase.y - 0.22 : vase.y + 0.22;
                    // If detourY is too extreme, choose the other side
                    if (Math.abs(detourY) > 0.45) {
                        detourY = vase.y > 0 ? vase.y + 0.22 : vase.y - 0.22;
                    }
                    yield* robot.moveTo(nearestX, detourY, z);
                }
            }
        }
        yield* robot.moveTo(x, y, z);
    }

    // Main loop to retry if slip/movement happens, up to 3 attempts
    for (let attempt = 1; attempt <= 3; attempt++) {
        robot.log(`Attempt ${attempt} starting.`);
        yield* robot.open();

        // 1. Locate objects fresh on every attempt
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");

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
        let graspZ = 0.032; // lower slightly to ensure solid contact with the 4.4cm cube

        // 2. Move above blue block safely avoiding vase
        robot.log("Moving above blue block.");
        yield* safeMoveTo(block.x, block.y, hoverZ);

        // 3. Lower and grab
        robot.log("Lowering to blue block.");
        yield* robot.moveTo(block.x, block.y, graspZ);

        robot.log("Closing gripper.");
        yield* robot.close();

        // 4. Lift the blue block
        robot.log("Lifting blue block.");
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify if block was actually picked up successfully
        let currentTip = robot.tip();
        block = robot.see("blue_block");
        if (!block || !currentTip || Math.abs(block.z - currentTip.z) > 0.08) {
            robot.log("Slip detected! Block is not securely in hand. Retrying...");
            yield* robot.open();
            continue; 
        }

        // 5. Re-locate cup right before placing (handles moving cup)
        cup = robot.see("red_cup");
        if (!cup) {
            cup = { x: 0.4, y: 0, z: 0.05 };
        }

        robot.log("Moving above red cup.");
        yield* safeMoveTo(cup.x, cup.y, hoverZ);

        // 6. Lower block onto cup carefully
        // Cup is 10cm tall (z ~ 0.05, top is ~0.10). Block is 4.4cm. 
        // Place at z = 0.145 to gently rest on top without slamming into the cup and knocking it over.
        let stackZ = 0.145;
        robot.log("Lowering block onto red cup.");
        yield* robot.moveTo(cup.x, cup.y, stackZ);

        // 7. Open gripper to release
        robot.log("Opening gripper.");
        yield* robot.open();

        // 8. Retreat safely
        robot.log("Retreating arm.");
        yield* robot.moveTo(cup.x, cup.y, hoverZ);

        // 9. Final Verification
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
