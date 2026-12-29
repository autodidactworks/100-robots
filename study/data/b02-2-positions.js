function* program(robot) {
    robot.log("Starting robust stacking task: Stack blue block on red cup without hitting glass vase.");

    // Helper: Safely open gripper and move to position
    function* safeMoveTo(x, y, z) {
        yield* robot.moveTo(x, y, z);
    }

    // Helper to check if block is successfully grasped (z should be significantly higher than table if lifted)
    function isHoldingBlock() {
        let tip = robot.tip();
        let block = robot.see("blue_block");
        // If block is close to fingertips and higher up, we have it.
        if (block && Math.abs(tip.x - block.x) < 0.05 && Math.abs(tip.y - block.y) < 0.05 && block.z > 0.05) {
            return true;
        }
        return false;
    }

    // Main execution loop with retries for slipping or moving objects
    let maxRetries = 3;
    let success = false;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        robot.log("Attempt " + (attempt + 1));

        // 1. Locate objects dynamically
        let blockPos = robot.see("blue_block");
        let cupPos = robot.see("red_cup");
        let vasePos = robot.see("glass_vase");

        if (!blockPos || !cupPos) {
            robot.log("Missing blue_block or red_cup. Retrying...");
            continue;
        }

        // 2. Approach and pick up the blue block
        yield* robot.open();

        // Move above block
        yield* safeMoveTo(blockPos.x, blockPos.y, blockPos.z + 0.15);
        // Move down to block (block is 4.4cm cube, center is at z + 0.022, so grasp near z + 0.02)
        yield* safeMoveTo(blockPos.x, blockPos.y, blockPos.z + 0.02);

        yield* robot.close();

        // Lift block up
        yield* safeMoveTo(blockPos.x, blockPos.y, blockPos.z + 0.20);

        // Verify we actually picked it up
        // Re-check block position; if it's still on the table (z low), we missed or slipped.
        let currentBlock = robot.see("blue_block");
        if (!currentBlock || currentBlock.z < 0.08) {
            robot.log("Block slip detected! Retrying pick up.");
            continue;
        }

        // 3. Re-locate cup in case it moved
        cupPos = robot.see("red_cup");
        if (!cupPos) {
            robot.log("Lost track of red cup! Retrying...");
            yield* robot.open();
            continue;
        }

        // 4. Plan path to cup, avoiding the glass vase if present
        let targetX = cupPos.x;
        let targetY = cupPos.y;
        // Red cup is 10cm tall (z ~ 0.05 + 0.10 = 0.15 top). Block is 4.4cm.
        // Place on top means target z is cup height + half block + clearance
        let placeZ = cupPos.z + 0.05 + 0.022 + 0.02; // ~0.14
        let transitZ = 0.25; // Safe high transit to clear vase (vase is 14cm tall ~ 0.14 high)

        if (vasePos) {
            // Check if vase is between current position and cup, and needs avoidance
            let tip = robot.tip();
            // Simple obstruction check: if vase is close to the direct line between tip and cup
            let crossX = vasePos.x;
            let crossY = vasePos.y;
            
            // If vase is directly in the path, route around it via Y offset
            let midY = (tip.y + targetY) / 2;
            if (Math.abs(crossY - midY) < 0.12 && Math.abs(crossX - (tip.x + targetX)/2) < 0.15) {
                let safeY = crossY > 0 ? crossY + 0.15 : crossY - 0.15;
                robot.log("Routing around vase via intermediate waypoint Y=" + safeY);
                yield* safeMoveTo(tip.x, safeY, transitZ);
                yield* safeMoveTo(targetX, safeY, transitZ);
            }
        }

        // Move above the cup safely
        yield* safeMoveTo(targetX, targetY, transitZ);

        // Re-check cup position right before placing (in case cup moved!)
        let finalCupPos = robot.see("red_cup");
        if (finalCupPos) {
            targetX = finalCupPos.x;
            targetY = finalCupPos.y;
            placeZ = finalCupPos.z + 0.05 + 0.022 + 0.01;
        }

        // Lower onto the cup
        yield* safeMoveTo(targetX, targetY, placeZ);

        // Release block
        yield* robot.open();

        // Retract safely straight up
        yield* safeMoveTo(targetX, targetY, placeZ + 0.15);

        // 5. Verify success: Check if block is now stacked on top of the cup
        let checkBlock = robot.see("blue_block");
        let checkCup = robot.see("red_cup");

        if (checkBlock && checkCup) {
            let dx = Math.abs(checkBlock.x - checkCup.x);
            let dy = Math.abs(checkBlock.y - checkCup.y);
            let dz = checkBlock.z - checkCup.z;

            robot.log(`Verification: dx=${dx.toFixed(3)}, dy=${dy.toFixed(3)}, dz=${dz.toFixed(3)}`);

            // Block should be closely aligned in X/Y and sitting higher than the cup base
            if (dx < 0.05 && dy < 0.05 && dz > 0.08) {
                success = true;
                break;
            } else {
                robot.log("Verification failed: Block not correctly stacked on cup. Retrying...");
            }
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to complete task within retry limit.");
    }
}
