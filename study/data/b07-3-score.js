function* program(robot) {
    robot.log("Starting robust stacking task.");

    const HOVER_Z = 0.22;
    const GRASP_Z = 0.022; // Center of 4.4cm cube when resting on table
    const LIFT_Z = 0.22;

    // Helper: Safely move to (x, y, z) staying at or above HOVER_Z during transit
    function* safeTransit(x, y, z) {
        let tip = robot.tip();
        // If we are currently below hover, lift up first
        if (tip.z < HOVER_Z) {
            yield* robot.moveTo(tip.x, tip.y, HOVER_Z);
        }
        // Move horizontally at hover height
        yield* robot.moveTo(x, y, HOVER_Z);
        // Move to target z
        yield* robot.moveTo(x, y, z);
    }

    let grasped = false;
    let attempts = 0;

    // 1. Grasp the blue block robustly with retry/verification loop
    while (!grasped && attempts < 5) {
        attempts++;
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Cannot see blue block, waiting/retrying...");
            continue;
        }

        robot.log(`Attempt ${attempts}: Grasping block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);

        // Approach and grip
        yield* safeTransit(block.x, block.y, HOVER_Z);
        yield* robot.moveTo(block.x, block.y, GRZ = 0.03);
        yield* robot.close();
        
        // Lift up
        yield* robot.moveTo(block.x, block.y, LIFT_Z);

        // Verify if we actually hold the block
        // If held, the block should be right at the fingertips (tip() roughly matches block position)
        let tip = robot.tip();
        block = robot.see("blue_block");
        if (block) {
            let dist = Math.hypot(block.x - tip.x, block.y - tip.y, block.z - tip.z);
            if (dist < 0.06 && block.z > 0.10) {
                grasped = true;
                robot.log("Block successfully grasped and verified in gripper.");
            } else {
                robot.log(`Grasp check failed (dist: ${dist.toFixed(3)}, z: ${block.z.toFixed(3)}). Retrying...`);
            }
        }
    }

    if (!grasped) {
        robot.log("Failed to grasp blue block after multiple attempts.");
        return;
    }

    // 2. Place on red cup with dynamic tracking (since cup can move during the job)
    let stacked = false;
    let placeAttempts = 0;

    while (!stacked && placeAttempts < 5) {
        placeAttempts++;

        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Cannot see red cup, waiting/fallback...");
            cup = { x: 0.4, y: 0.0 }; // fallback
        } else {
            robot.log(`Place Attempt ${placeAttempts}: Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        }

        // Cup is 10cm tall (z = 0.10). Block is 4.4cm cube.
        // Stack height: cup top (0.10) + half block height (0.022) = 0.122. 
        // Give a tiny extra to ensure it clears/sits nicely: 0.125
        const STACK_Z = 0.125;

        // Move high above current cup position
        yield* safeTransit(cup.x, cup.y, HOVER_Z);
        
        // Re-check cup position right before lowering in case it moved while we were transiting
        let freshCup = robot.see("red_cup");
        let targetX = freshCup ? freshCup.x : cup.x;
        let targetY = freshCup ? freshCup.y : cup.y;

        yield* robot.moveTo(targetX, targetY, HOVER_Z);
        yield* robot.moveTo(targetX, targetY, STACK_Z);

        // Open gripper to release block
        yield* robot.open();

        // Retreat upward safely
        yield* robot.moveTo(targetX, targetY, HOVER_Z);

        // 3. Verify task completion strictly according to requirements:
        // "Stack the blue block on top of the red cup."
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Block is stacked if its XY is very close to the cup, and its Z is above the cup top (> 0.10)
            if (xyDist < 0.06 && finalBlock.z > 0.09 && finalBlock.z < 0.20) {
                stacked = true;
                robot.log("Verification SUCCESS: Blue block is stacked on red cup.");
            } else {
                robot.log(`Verification failed (xyDist: ${xyDist.toFixed(3)}, blockZ: ${finalBlock.z.toFixed(3)}). Retrying place...`);
                // If block is still on table or missed, let's try to re-grasp if close, or loop
                let tip = robot.tip();
                let tipBlockDist = Math.hypot(finalBlock.x - tip.x, finalBlock.y - tip.y);
                if (tipBlockDist < 0.08 && finalBlock.z < 0.08) {
                    // Try to pick it up again
                    yield* safeTransit(finalBlock.x, finalBlock.y, HOVER_Z);
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, GRASP_Z);
                    yield* robot.close();
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, LIFT_Z);
                }
            }
        } else {
            // If visibility is temporarily occluded but we finished the sequence, double check with a small wait/re-see
            let b2 = robot.see("blue_block");
            let c2 = robot.see("red_cup");
            if (b2 && c2 && Math.hypot(b2.x - c2.x, b2.y - c2.y) < 0.06 && b2.z > 0.09) {
                stacked = true;
            }
        }
    }

    if (stacked) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to stack block securely within attempt limit.");
    }
}
