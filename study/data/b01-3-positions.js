function* program(robot) {
    robot.log("Starting reliable stacking task.");

    // Ensure gripper starts open
    yield* robot.open();

    // Helper for safe movement with high arcs to avoid knocking over the vase or cup
    function* safeMove(targetX, targetY, targetZ) {
        const currentTip = robot.tip();
        const clearanceZ = 0.28; // High enough to clear vase (14cm) and cup (10cm)
        
        // If we are currently low or target is low, use a high intermediate waypoint
        if (currentTip.z < 0.2 || targetZ < 0.2) {
            if (currentTip.z < clearanceZ) {
                yield* robot.moveTo(currentTip.x, currentTip.y, clearanceZ);
            }
            yield* robot.moveTo(targetX, targetY, clearanceZ);
        }
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Step 1: Initial perception
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    
    if (!block || !cup) {
        robot.log("Error: Could not see block or cup.");
        return;
    }

    // Step 2: Pick up the blue block robustly
    const hoverHeight = 0.20;
    const graspHeight = 0.022; // Half of 4.4cm cube

    robot.log("Moving above blue block...");
    yield* safeMove(block.x, block.y, hoverHeight);
    yield* safeMove(block.x, block.y, graspHeight);

    robot.log("Closing gripper...");
    yield* robot.close();
    // Brief pause/move up to secure grip
    yield* safeMove(block.x, block.y, hoverHeight);

    // Step 3: Verify grasp - check if block is actually held in the gripper
    let tip = robot.tip();
    block = robot.see("blue_block");
    
    // If block is far from fingertips or fallen to table, retry grasp once
    if (!block || Math.hypot(block.x - tip.x, block.y - tip.y) > 0.08 || block.z < 0.05) {
        robot.log("Grasp slip detected, retrying grip...");
        yield* robot.open();
        block = robot.see("blue_block");
        if (!block) return;
        yield* safeMove(block.x, block.y, hoverHeight);
        yield* safeMove(block.x, block.y, graspHeight);
        yield* robot.close();
        yield* safeMove(block.x, block.y, hoverHeight);
    }

    // Step 4: Approach cup with dynamic tracking (handles cups that move during the task)
    robot.log("Approaching red cup...");
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.5, y: 0, z: 0.05 };
    }

    // Move to a high pre-place position directly above the cup
    yield* safeMove(cup.x, cup.y, 0.30);

    // Re-locate cup right before descent to ensure we follow any movement
    cup = robot.see("red_cup") || cup;

    // Cup height is 10cm (z = cup.z + 0.10). Block is 4.4cm (half = 0.022).
    // Place target: cup top z + block half height = cup.z + 0.10 + 0.022 = cup.z + 0.122
    // Wait, fingertips hold the block from the sides/top, so fingertips need to be at cup.z + 0.10 + 0.044 (block top) or slightly above.
    // The moveTo command moves the point *between the fingertips*. Since gripper holds the block, fingertips are at the center of the block.
    // Block center when stacked on top of cup = cup top (cup.z + 0.10) + block half-height (0.022) = cup.z + 0.122.
    const placeZ = cup.z + 0.122;

    robot.log("Lowering onto cup...");
    yield* safeMove(cup.x, cup.y, placeZ + 0.05);
    yield* safeMove(cup.x, cup.y, placeZ);

    // Release block
    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    yield* safeMove(cup.x, cup.y, placeZ + 0.20);
    yield* safeMove(0.40, 0, 0.30);

    // Step 5: Final verification loop
    // Check if the block is successfully stacked (close to cup x,y and at correct height)
    let stackedSuccessfully = false;
    for (let i = 0; i < 3; i++) {
        block = robot.see("blue_block");
        cup = robot.see("red_cup");

        if (block && cup) {
            const hDist = Math.hypot(block.x - cup.x, block.y - cup.y);
            const expectedZ = cup.z + 0.10; // Cup top surface
            const heightDiff = block.z - expectedZ;

            robot.log(`Check ${i}: hDist=${hDist.toFixed(3)}, heightDiff=${heightDiff.toFixed(3)}`);

            // If block is centered on cup (cup radius ~0.031m) and resting on top (~0.044m height)
            if (hDist < 0.035 && heightDiff > 0.02 && heightDiff < 0.07) {
                stackedSuccessfully = true;
                break;
            } else if (block.z < 0.04 && hDist < 0.12) {
                // If it missed and fell next to the cup, try once more to pick and place
                robot.log("Missed stack, retrying placement...");
                yield* safeMove(block.x, block.y, hoverHeight);
                yield* safeMove(block.x, block.y, graspHeight);
                yield* robot.close();
                yield* safeMove(block.x, block.y, hoverHeight);

                cup = robot.see("red_cup") || cup;
                yield* safeMove(cup.x, cup.y, 0.30);
                const retryPlaceZ = cup.z + 0.122;
                yield* safeMove(cup.x, cup.y, retryPlaceZ);
                yield* robot.open();
                yield* safeMove(cup.x, cup.y, retryPlaceZ + 0.20);
            } else {
                break;
            }
        }
    }

    // Final sanity check before calling done
    block = robot.see("blue_block");
    cup = robot.see("red_cup");
    if (block && cup) {
        const finalDist = Math.hypot(block.x - cup.x, block.y - cup.y);
        if (finalDist < 0.04) {
            stackedSuccessfully = true;
        }
    }

    if (stackedSuccessfully) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task finished, but stacking could not be verified.");
    }
}
