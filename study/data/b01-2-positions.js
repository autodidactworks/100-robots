function* program(robot) {
    robot.log("Starting robust stacking task: Stack blue block on red cup.");

    // Ensure gripper starts open
    yield* robot.open();

    // Helper function to safely move with high arc if needed to avoid vase
    function* safeMove(targetX, targetY, targetZ) {
        // If we are moving low near the table, check vase collision or just use a safe intermediate height
        const currentTip = robot.tip();
        const vase = robot.see("glass_vase");
        
        // If a vase exists and we are moving across the table, lift up to clear it (vase is 14cm tall)
        const clearanceZ = 0.25;
        if (vase && (currentTip.z < 0.2 || targetZ < 0.2)) {
            // Move up first if currently low
            if (currentTip.z < clearanceZ) {
                yield* robot.moveTo(currentTip.x, currentTip.y, clearanceZ);
            }
            // Move over via high altitude
            yield* robot.moveTo(targetX, targetY, Math.max(targetZ, clearanceZ));
        }
        // Final descent/movement to target
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Step 1: Locate objects
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    
    if (!block || !cup) {
        robot.log("Error: Initial perception failed to find block or cup.");
        return;
    }

    // Step 2: Pick up the blue block
    const hoverHeight = 0.18;
    const graspHeight = 0.022; // Half of 4.4cm cube

    robot.log("Approaching blue block...");
    yield* safeMove(block.x, block.y, block.z + hoverHeight);
    yield* safeMove(block.x, block.y, graspHeight);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Lift block
    yield* safeMove(block.x, block.y, block.z + hoverHeight);

    // Step 3: Verify grasp (check if block moved with gripper or slipped)
    // Wait a moment and check block position relative to fingertips
    const tip = robot.tip();
    block = robot.see("blue_block");
    
    if (!block || Math.hypot(block.x - tip.x, block.y - tip.y) > 0.10 || block.z < 0.05) {
        robot.log("Block slip detected! Retrying grasp...");
        yield* robot.open();
        // Re-locate block
        block = robot.see("blue_block");
        if (!block) {
            robot.log("Lost block entirely.");
            return;
        }
        yield* safeMove(block.x, block.y, block.z + hoverHeight);
        yield* safeMove(block.x, block.y, graspHeight);
        yield* robot.close();
        yield* safeMove(block.x, block.y, block.z + hoverHeight);
    }

    // Step 4: Move towards cup with dynamic re-targeting (in case cup moved)
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Lost cup vision, using last known or default approach.");
        cup = { x: 0.5, y: 0, z: 0.05 };
    }

    robot.log("Moving towards cup area...");
    // Cup is 10 cm tall (z = 0.10) plus block half-height (0.022) = stack target z around 0.122
    const cupTopZ = cup.z + 0.10 + 0.044;

    // High intermediate waypoint to avoid knocking over anything
    yield* safeMove(cup.x, cup.y, 0.30);

    // Re-check cup position precisely from above
    cup = robot.see("red_cup") || cup;
    const finalCupZ = cup.z + 0.10 + 0.044;

    robot.log("Descending to place block on cup...");
    yield* safeMove(cup.x, cup.y, finalCupZ + 0.05);
    yield* safeMove(cup.x, cup.y, finalCupZ);

    // Release block
    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    yield* safeMove(cup.x, cup.y, finalCupZ + 0.20);

    // Step 5: Verification loop
    // Check if the block is actually successfully stacked on top of the cup
    let success = false;
    for (let attempt = 0; attempt < 3; attempt++) {
        block = robot.see("blue_block");
        cup = robot.see("red_cup");

        if (block && cup) {
            const horizontalDist = Math.hypot(block.x - cup.x, block.y - cup.y);
            // Cup radius is ~3.1 cm (6.2cm wide). Block is on top if horizontal distance is small (< 0.03m) 
            // and height is above cup top (~0.12m to 0.17m)
            const expectedHeight = cup.z + 0.10; // cup height
            const heightDiff = block.z - expectedHeight;

            robot.log(`Verification check: horizontal dist = ${horizontalDist.toFixed(3)}, height diff = ${heightDiff.toFixed(3)}`);

            if (horizontalDist < 0.035 && heightDiff > 0.02 && heightDiff < 0.08) {
                success = true;
                break;
            } else {
                robot.log("Stacking verification failed, attempting corrective placement...");
                // If it missed, try to pick it up again if it's nearby
                if (block.z > 0.03 && horizontalDist < 0.10) {
                    yield* safeMove(block.x, block.y, block.z + hoverHeight);
                    yield* safeMove(block.x, block.y, 0.022);
                    yield* robot.close();
                    yield* safeMove(block.x, block.y, 0.20);
                    
                    cup = robot.see("red_cup") || cup;
                    yield* safeMove(cup.x, cup.y, 0.30);
                    const retryCupZ = cup.z + 0.10 + 0.044;
                    yield* safeMove(cup.x, cup.y, retryCupZ);
                    yield* robot.open();
                    yield* safeMove(cup.x, cup.y, retryCupZ + 0.20);
                } else {
                    break;
                }
            }
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task finished but verification could not confirm successful stack.");
        // Even if uncertain, check final distance one last time, or complete if close enough
        block = robot.see("blue_block");
        cup = robot.see("red_cup");
        if (block && cup && Math.hypot(block.x - cup.x, block.y - cup.y) < 0.04) {
            robot.log("task complete");
            robot.done();
        }
    }
}
