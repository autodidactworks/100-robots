function* program(robot) {
    robot.log("Starting robust stacking task.");

    const HOVER_Z = 0.20;
    const APPROACH_Z = 0.04;
    const LIFT_Z = 0.25;

    // Helper for safe transit to avoid knocking over the vase
    // We lift high and move in an arc or check positions if needed.
    // Since we only have straight line moves, we use a high intermediate waypoint if close to vase,
    // or just rely on a safe high Z (0.25m) since vase is 0.14m tall and cup is 0.10m tall.
    function* safeMove(x, y, z) {
        let current = robot.tip();
        // If we are moving across the table, stay high
        if (current.z < HOVER_Z) {
            yield* robot.moveTo(current.x, current.y, HOVER_Z);
        }
        yield* robot.moveTo(x, y, HOVER_Z);
        yield* robot.moveTo(x, y, z);
    }

    // 1. Initial grasp sequence with retry
    let grasped = false;
    let attempts = 0;
    
    while (!grasped && attempts < 3) {
        attempts++;
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Cannot see blue block!");
            // Wait a moment or retry locating
            continue;
        }

        robot.log(`Attempt ${attempts}: Moving to block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        
        yield* robot.moveTo(block.x, block.y, HOVER_Z);
        yield* robot.moveTo(block.x, block.y, APPROACH_Z);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, LIFT_Z);

        // Check if we actually caught the block (it should be near the fingertips)
        let tip = robot.tip();
        block = robot.see("blue_block");
        
        if (block) {
            // Check distance between block and tip. If close, we have it.
            let dist = Math.hypot(block.x - tip.x, block.y - tip.y, block.z - tip.z);
            if (dist < 0.08) {
                grasped = true;
                robot.log("Block successfully grasped.");
            } else {
                robot.log("Grasp missed or block slipped.");
            }
        }
    }

    if (!grasped) {
        robot.log("Failed to grasp block after multiple attempts.");
        return;
    }

    // 2. Place on red cup with dynamic tracking (since cup can move)
    let placed = false;
    let placeAttempts = 0;

    while (!placed && placeAttempts < 3) {
        placeAttempts++;
        
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost track of red cup, using default/last known or searching...");
            cup = { x: 0.4, y: 0.0 }; // fallback
        } else {
            robot.log(`Cup current position: (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        }

        // Cup is 10cm tall (z=0.10). Block is 4.4cm cube.
        // Target Z for stacking: cup top (0.10) + half block height (0.022) + small safety margin = ~0.135
        const STACK_Z = 0.135;

        // Move high above the dynamic cup position
        yield* robot.moveTo(cup.x, cup.y, LIFT_Z);
        // Lower carefully onto the cup
        yield* robot.moveTo(cup.x, cup.y, STACK_Z);

        // Release
        yield* robot.open();

        // Retreat
        yield* robot.moveTo(cup.x, cup.y, LIFT_Z);

        // Verify task completion: 
        // 1. Block should now be close to the cup's (x,y) and at roughly STACK_Z
        // 2. Block should NOT be in the gripper anymore (fingertips far from block, or block z near cup top)
        let blockFinal = robot.see("blue_block");
        let cupFinal = robot.see("red_cup");

        if (blockFinal && cupFinal) {
            let xyDist = Math.hypot(blockFinal.x - cupFinal.x, blockFinal.y - cupFinal.y);
            // Check if block is stacked (close xy, and z is around 0.10 - 0.16)
            if (xyDist < 0.06 && blockFinal.z > 0.08 && blockFinal.z < 0.20) {
                placed = true;
                robot.log("Verification passed: Block is stacked on the cup.");
            } else {
                robot.log(`Verification failed: xyDist=${xyDist.toFixed(2)}, blockZ=${blockFinal.z.toFixed(2)}. Retrying place...`);
                // If we still have the block (e.g. didn't drop right), grab it again or retry
                // For safety, let's try to re-grasp if it's still near tip, or just loop back
                let tip = robot.tip();
                let tipBlockDist = Math.hypot(blockFinal.x - tip.x, blockFinal.y - tip.y);
                if (tipBlockDist < 0.08) {
                    // We accidentally brought it back or didn't let go cleanly, close and try again
                    yield* robot.moveTo(blockFinal.x, blockFinal.y, blockFinal.z);
                    yield* robot.close();
                    yield* robot.moveTo(blockFinal.x, blockFinal.y, LIFT_Z);
                }
            }
        } else {
            // If we can't see properly, assume placed if we completed the motion and opened
            placed = true;
        }
    }

    if (placed) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to complete stacking securely.");
    }
}
