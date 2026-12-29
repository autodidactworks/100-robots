function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper function to safely move while checking for vase collision
    function* safeMove(targetX, targetY, targetZ) {
        let vase = robot.see("glass_vase");
        let tip = robot.tip();
        
        // If vase is present, check if we need to detour around it
        if (vase) {
            let safeDistance = 0.12; // Min distance to keep from vase center
            // Simple check: if the direct path passes too close to the vase in XY plane
            // We use a waypoint via a safe side if necessary.
            let midX = (tip.x + targetX) / 2;
            let midY = (tip.y + targetY) / 2;
            let distToVase = Math.hypot(midX - vase.x, midY - vase.y);
            
            if (distToVase < safeDistance) {
                // Detour around the vase on the side further from origin/y-axis
                let detourY = vase.y > 0 ? vase.y + 0.15 : vase.y - 0.15;
                yield* robot.moveTo(tip.x, detourY, Math.max(tip.z, 0.18));
                yield* robot.moveTo(targetX, detourY, Math.max(tip.z, 0.18));
            }
        }
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // 1. Initial Grasp Loop (retry if slip occurs)
    let maxGrabs = 3;
    let grabbed = false;
    let hoverZ = 0.18;
    let graspZ = 0.032; // Optimized for 4.4cm cube grasp

    for (let attempt = 1; attempt <= maxGrabs; attempt++) {
        yield* robot.open();
        
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Error: Could not find blue block or red cup.");
            return;
        }

        robot.log(`Grab attempt ${attempt}: Moving above blue block.`);
        yield* safeMove(block.x, block.y, hoverZ);

        robot.log("Lowering to blue block.");
        yield* robot.moveTo(block.x, block.y, graspZ);

        robot.log("Closing gripper.");
        yield* robot.close();

        robot.log("Lifting blue block.");
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify if block is actually in the gripper (check if tip is holding something or block moved with tip)
        let currentTip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        if (currentBlock && Math.hypot(currentBlock.x - currentTip.x, currentBlock.y - currentTip.y) < 0.06) {
            grabbed = true;
            break;
        } else {
            robot.log("Block slip detected, retrying grab...");
            yield* robot.open();
        }
    }

    if (!grabbed) {
        robot.log("Failed to securely grab block after multiple attempts.");
        return;
    }

    // 2. Stacking Loop (retry if cup moves or stacking fails verification)
    let maxStackAttempts = 3;
    let stacked = false;

    for (let attempt = 1; attempt <= maxStackAttempts; attempt++) {
        // Re-read cup position dynamically because someone might move it!
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!cup) {
            robot.log("Error: Red cup disappeared.");
            break;
        }

        // Check if cup is knocked over (cup height is 10cm, if z is very low or reported height changes drastically)
        if (cup.z < 0.04) {
            robot.log("Warning: Red cup appears knocked over.");
        }

        // Cup is 10 cm tall (z ~ 0.10 center, top is around z = 0.10). 
        // Block is 4.4cm cube. Stack top should place block bottom just resting on cup top (z ~ 0.12 - 0.13).
        let stackZ = 0.135; 

        robot.log(`Stack attempt ${attempt}: Moving above red cup at (${cup.x.toFixed(3)}, ${cup.y.toFixed(3)}).`);
        yield* safeMove(cup.x, cup.y, hoverZ);

        robot.log("Lowering block onto red cup.");
        yield* robot.moveTo(cup.x, cup.y, stackZ);

        robot.log("Opening gripper.");
        yield* robot.open();

        // Retreat safely
        yield* robot.moveTo(cup.x, cup.y, hoverZ);

        // VERIFICATION: Check if block is actually stacked on top of the cup
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let horizontalDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Block should be directly above cup (within ~3cm XY) and higher than table (z > 0.10)
            if (horizontalDist < 0.04 && finalBlock.z > 0.08) {
                stacked = true;
                break;
            } else {
                robot.log(`Stack verification failed. Dist: ${horizontalDist.toFixed(3)}, Z: ${finalBlock.z.toFixed(3)}. Retrying...`);
                // Try to re-grab the block if it's still accessible
                yield* safeMove(finalBlock.x, finalBlock.y, hoverZ);
                yield* robot.moveTo(finalBlock.x, finalBlock.y, graspZ);
                yield* robot.close();
                yield* robot.moveTo(finalBlock.x, finalBlock.y, hoverZ);
            }
        }
    }

    if (stacked) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to successfully stack the block after retries.");
    }
}
