function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper: Check if the line segment from (x1, y1) to (x2, y2) passes too close to the glass vase
    function collidesWithVase(x1, y1, x2, y2, vase) {
        if (!vase) return false;
        // Vector from start to end
        let dx = x2 - x1;
        let dy = y2 - y1;
        let lenSq = dx * dx + dy * dy;
        
        // Project vase onto the line segment to find closest point
        let t = 0;
        if (lenSq > 0.00001) {
            t = ((vase.x - x1) * dx + (vase.y - y1) * dy) / lenSq;
            t = Math.max(0, Math.min(1, t));
        }
        
        let closestX = x1 + t * dx;
        let closestY = y1 + t * dy;
        
        let dist = Math.hypot(vase.x - closestX, vase.y - closestY);
        // Vase radius is ~5.2cm diameter (2.6cm radius) + safety margin
        return dist < 0.12;
    }

    // Safe move function with rigorous obstacle avoidance for the glass vase
    function* safeMove(targetX, targetY, targetZ) {
        let vase = robot.see("glass_vase");
        let tip = robot.tip();
        
        if (vase && collidesWithVase(tip.x, tip.y, targetX, targetY, vase)) {
            robot.log("Vase avoidance triggered: planning detour.");
            // Determine which side of the vase to detour around based on Y positions
            let detourY = (targetY >= vase.y) ? vase.y + 0.18 : vase.y - 0.18;
            let intermediateZ = Math.max(tip.z, targetZ, 0.22); // Lift higher to clear vase (14cm tall)
            
            yield* robot.moveTo(tip.x, tip.y, intermediateZ);
            yield* robot.moveTo(tip.x, detourY, intermediateZ);
            yield* robot.moveTo(targetX, detourY, intermediateZ);
        }
        
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    let maxGrabs = 3;
    let grabbed = false;
    let hoverZ = 0.22; // Safe height above 14cm vase and 10cm cup
    let graspZ = 0.032; // Grasp height for 4.4cm cube

    // 1. Grasp Loop with slip check
    for (let attempt = 1; attempt <= maxGrabs; attempt++) {
        yield* robot.open();
        
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");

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
        yield* safeMove(block.x, block.y, hoverZ);

        // Verify grip by checking if block position follows gripper tip
        let currentTip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        if (currentBlock && Math.hypot(currentBlock.x - currentTip.x, currentBlock.y - currentTip.y) < 0.05 && currentBlock.z > 0.08) {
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

    // 2. Stacking Loop with dynamic cup tracking & knocked-over check
    let maxStackAttempts = 3;
    let stacked = false;

    for (let attempt = 1; attempt <= maxStackAttempts; attempt++) {
        let cup = robot.see("red_cup");

        if (!cup) {
            robot.log("Error: Red cup disappeared.");
            break;
        }

        // Cup is 10 cm tall. If z < 0.04 or z > 0.07, it's likely knocked over or invalid.
        if (cup.z < 0.04 || cup.z > 0.07) {
            robot.log("Warning: Red cup appears knocked over or unstable.");
            break;
        }

        // Cup top is around z = 0.10. Block is 4.4cm cube. 
        // Place block so its bottom rests precisely on top of the cup (z = 0.10 + 0.022 = 0.122, plus slight margin for release).
        let stackZ = 0.130; 

        robot.log(`Stack attempt ${attempt}: Moving above red cup at (${cup.x.toFixed(3)}, ${cup.y.toFixed(3)}).`);
        yield* safeMove(cup.x, cup.y, hoverZ);

        robot.log("Lowering block onto red cup.");
        yield* robot.moveTo(cup.x, cup.y, stackZ);

        robot.log("Opening gripper.");
        yield* robot.open();

        // Retreat cleanly straight up first to avoid dragging the block
        let releasedTip = robot.tip();
        yield* robot.moveTo(releasedTip.x, releasedTip.y, hoverZ);

        // VERIFICATION: Check if block is stacked and robot is NOT holding it
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        let finalTip = robot.tip();

        if (finalBlock && finalCup) {
            let horizontalDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            let distToTip = Math.hypot(finalBlock.x - finalTip.x, finalBlock.y - finalTip.y);
            
            // Requirements for success:
            // 1. Block is close to cup center XY (< 0.04m)
            // 2. Block is at stacking height (z > 0.10)
            // 3. Robot gripper has moved away from the block (> 0.08m away in XY)
            if (horizontalDist < 0.04 && finalBlock.z > 0.10 && distToTip > 0.08) {
                stacked = true;
                break;
            } else {
                robot.log(`Stack verification failed. HorizDist: ${horizontalDist.toFixed(3)}, Z: ${finalBlock.z.toFixed(3)}, TipDist: ${distToTip.toFixed(3)}. Retrying...`);
                // If block is still reachable and not knocked over, try to re-grab
                if (finalBlock.z > 0.03 && finalBlock.z < 0.15) {
                    yield* safeMove(finalBlock.x, finalBlock.y, hoverZ);
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, graspZ);
                    yield* robot.close();
                    yield* safeMove(finalBlock.x, finalBlock.y, hoverZ);
                } else {
                    break;
                }
            }
        }
    }

    if (stacked) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to successfully stack the block.");
    }
}
