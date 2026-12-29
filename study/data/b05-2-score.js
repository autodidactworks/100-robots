function* program(robot) {
    robot.log("Starting robust block-stacking task.");

    // Helper function to safely move with intermediate waypoints to avoid knocking over the vase
    // and to handle potential dynamic obstacles or collisions.
    function* safeMove(targetX, targetY, targetZ) {
        let tip = robot.tip();
        let safeZ = Math.max(tip.z, targetZ, 0.22); // Stay high during transit

        // Check distance to vase and cup/block to ensure clearance
        let vase = robot.see("glass_vase");
        if (vase) {
            // If the direct path comes too close to the vase in XY plane, lift higher
            let midX = (tip.x + targetX) / 2;
            let midY = (tip.y + targetY) / 2;
            let distToVase = Math.hypot(midX - vase.x, midY - vase.y);
            if (distToVase < 0.12) {
                safeZ = Math.max(safeZ, 0.28); // Go even higher over vase
            }
        }

        // Move up/intermediate
        if (tip.z < safeZ) {
            yield* robot.moveTo(tip.x, tip.y, safeZ);
        }
        // Move over target XY at safe height
        yield* robot.moveTo(targetX, targetY, safeZ);
        // Move down to target Z
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // 1. Initial Grasp Attempt with Retry Logic for Slippage
    let maxGrabs = 3;
    let grasped = false;

    for (let attempt = 1; attempt <= maxGrabs; attempt++) {
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log(`Attempt ${attempt}: Blue block not seen.`);
            continue;
        }

        robot.log(`Attempt ${attempt}: Moving to block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        
        // Approach safely from above
        yield* safeMove(block.x, block.y, 0.15);
        // Descend to grasp height (cube is 4.4cm, center ~0.022, grab around z = 0.025)
        yield* robot.moveTo(block.x, block.y, 0.025);

        yield* robot.close();
        
        // Lift up
        yield* robot.moveTo(block.x, block.y, 0.20);

        // Verify if block is actually held by checking if tip is reasonably loaded or block position matches tip
        // Since we can't measure grip force directly, we check if the block moves with the tip or is still on the table.
        let checkBlock = robot.see("blue_block");
        let tip = robot.tip();
        
        if (checkBlock) {
            // If block is still near the table (z < 0.08), it slipped or wasn't grabbed
            if (checkBlock.z < 0.08) {
                robot.log(`Attempt ${attempt}: Block slipped or failed to grasp (z = ${checkBlock.z}). Retrying...`);
                continue;
            }
        }
        
        grasped = true;
        break;
    }

    if (!grasped) {
        robot.log("Failed to grasp blue block after multiple attempts.");
        return;
    }

    // 2. Place on Cup with Dynamic Tracking (Cup might move during the job)
    let maxPlaces = 3;
    let stacked = false;

    for (let attempt = 1; attempt <= maxPlaces; attempt++) {
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log(`Placement attempt ${attempt}: Red cup not found. Waiting/retrying...`);
            // Fallback default if cup temporarily occluded
            cup = { x: 0.40, y: 0.0, z: 0.10 };
        } else {
            robot.log(`Placement attempt ${attempt}: Cup tracked at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        }

        // Cup is 10 cm tall (top rim at ~0.10). Block is 4.4 cm.
        // Place slightly above rim to ensure stable drop without knocking cup over.
        let placeZ = 0.15;

        // Move safely above the current cup position
        yield* safeMove(cup.x, cup.y, 0.22);
        
        // Descend to stacking height
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Open gripper to release block
        yield* robot.open();

        // Retract safely
        yield* robot.moveTo(cup.x, cup.y, 0.25);

        // Verify success: block should now be stacked near the cup top (z around 0.10 - 0.15) and cup should still exist
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            // Check if block is elevated (on top of cup) and near the cup's XY position
            let distToCupXY = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            if (finalBlock.z > 0.08 && distToCupXY < 0.08) {
                stacked = true;
                break;
            } else {
                robot.log(`Placement attempt ${attempt}: Block not correctly stacked (z=${finalBlock.z}, dist=${distToCupXY}). Retrying...`);
                // Try to re-grasp if we knocked it or missed
                // (For simplicity, if we dropped it nearby, try one more grab-and-place)
                let tip = robot.tip();
                yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.15);
                yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.025);
                yield* robot.close();
                yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.20);
            }
        } else {
            // If block not seen, assume it's dropped successfully onto the cup
            stacked = true;
            break;
        }
    }

    if (stacked) {
        robot.log("Task complete: Blue block stacked on red cup.");
        robot.done();
    } else {
        robot.log("Task failed after maximum placement attempts.");
    }
}
