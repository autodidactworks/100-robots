function* program(robot) {
    robot.log("Starting highly robust stacking task: Blue block on red cup, avoiding glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    const hoverZ = 0.20;       // Safe high clearance to avoid knocking things over
    const graspZ = 0.035;      // Height to grasp the 4.4cm cube
    const maxAttempts = 4;     // Multiple retries for slips or moving cup

    // Helper: Safe movement that dynamically clears the glass vase and other obstacles
    function* safeMove(targetX, targetY, targetZ) {
        let vase = robot.see("glass_vase");
        let currentTip = robot.tip();

        if (vase) {
            // Distance in XY plane to vase from current position and target position
            let distCurrent = Math.hypot(currentTip.x - vase.x, currentTip.y - vase.y);
            let distTarget = Math.hypot(targetX - vase.x, targetY - vase.y);
            
            // If we are too close to the vase horizontally, lift up high first
            if (distCurrent < 0.16 || distTarget < 0.16) {
                if (currentTip.z < hoverZ) {
                    yield* robot.moveTo(currentTip.x, currentTip.y, hoverZ);
                }
                
                // If target is dangerously close to the vase, calculate a detour waypoint
                if (distTarget < 0.16) {
                    let dx = targetX - vase.x;
                    let dy = targetY - vase.y;
                    let len = Math.hypot(dx, dy) || 1;
                    // Push waypoint away from vase
                    let detourX = vase.x + (dx / len) * 0.18;
                    let detourY = vase.y + (dy / len) * 0.18;
                    yield* robot.moveTo(detourX, detourY, hoverZ);
                }
            }
        }
        
        // Ensure we travel at a safe height if moving across the table
        if (currentTip.z < hoverZ && targetZ < hoverZ) {
            yield* robot.moveTo(currentTip.x, currentTip.y, hoverZ);
        }

        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`Attempt ${attempt} of ${maxAttempts}`);

        // 1. Locate the block
        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Error: Blue block not found.");
            continue;
        }

        // 2. Approach and grasp the block
        yield* robot.open();
        yield* safeMove(block.x, block.y, hoverZ);
        yield* safeMove(block.x, block.y, graspZ);
        yield* robot.close();
        
        // Lift block up
        yield* safeMove(block.x, block.y, hoverZ);

        // 3. Verify if we actually successfully grasped the block.
        // If the block's current z position from robot.see() is still near 0 (table level) 
        // or lower than our lift height, it slipped out of the fingers.
        let checkBlock = robot.see("blue_block");
        if (!checkBlock || checkBlock.z < 0.08) {
            robot.log("Slip detected: Block did not lift with gripper. Retrying grasp...");
            yield* robot.open();
            continue;
        }

        // 4. Locate the cup dynamically (in case someone moved it during our grasp)
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Red cup not found, searching/defaulting.");
            cup = { x: 0.4, y: 0 };
        }

        // Cup is 10 cm tall (z = 0.10). Block is 4.4 cm cube.
        // Place z should be cup height + half block height + margin = ~0.155
        let placeZ = 0.155;

        // Move above the cup location
        yield* safeMove(cup.x, cup.y, hoverZ);

        // Re-check cup position right before descending in case it was moved while we travelled
        let freshCup = robot.see("red_cup");
        if (freshCup) {
            cup = freshCup;
        }

        // Descend to stack position
        yield* safeMove(cup.x, cup.y, placeZ);
        
        // Release block onto the cup
        yield* robot.open();

        // Retreat safely above cup
        yield* safeMove(cup.x, cup.y, hoverZ);

        // 5. Final Verification: Check if block is now stacked (z > 0.10)
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        
        if (finalBlock && finalCup) {
            // Check if block is elevated and close to cup XY
            let xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            if (finalBlock.z > 0.10 && xyDist < 0.08) {
                robot.log("Stacking verified successful!");
                success = true;
                break;
            } else {
                robot.log("Stacking verification failed (block position mismatch). Retrying...");
            }
        } else {
            // If we can't verify, but no error, assume success if block is high enough
            if (finalBlock && finalBlock.z > 0.10) {
                success = true;
                break;
            }
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed after maximum attempts.");
    }
}
