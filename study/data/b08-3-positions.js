function* program(robot) {
    robot.log("Starting robust stacking task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    const hoverZ = 0.20;
    const graspZ = 0.025; // 4.4cm cube center is ~0.022
    const transitZ = 0.28; // Safe height above everything (vase is 14cm tall, cup is 10cm)

    // Helper function to check if a straight line from current tip to (targetX, targetY) 
    // passes too close to the glass vase, and compute a safe waypoint if needed.
    function getSafeTransitPath(currentX, currentY, targetX, targetY) {
        let vase = robot.see("glass_vase");
        if (!vase) return [{x: targetX, y: targetY}];

        // Vase radius is ~2.6cm (5.2cm wide). Let's keep a 10cm clearance radius (0.10m).
        const clearance = 0.12;

        // Check line segment collision with vase (approximate via midpoint or sampling)
        // Simple approach: if the line passes close to vase (x, y), detour around it.
        let dx = targetX - currentX;
        let dy = targetY - currentY;
        let len = Math.sqrt(dx * dx + dy * dy);
        
        if (len < 0.001) return [{x: targetX, y: targetY}];

        // Closest point on line segment to vase
        let ux = dx / len;
        let uy = dy / len;
        let vx = vase.x - currentX;
        let vy = vase.y - currentY;
        let proj = vx * ux + vy * uy;
        proj = Math.max(0, Math.min(len, proj));
        
        let cx = currentX + proj * ux;
        let cy = currentY + proj * uy;
        let distToVase = Math.sqrt((cx - vase.x) * (cx - vase.x) + (cy - vase.y) * (cy - vase.y));

        if (distToVase < clearance) {
            // Collision risk! Route around the vase. Which side? 
            // Let's offset perpendicular to the line away from the vase.
            let perpX = -uy;
            let perpY = ux;
            // Dot product to check which side vase is on, push the other way
            let side = (vase.x - currentX) * perpY - (vase.y - currentY) * perpX;
            let sign = side >= 0 ? -1 : 1;
            
            let waypointX = vase.x + perpX * sign * clearance * 1.5;
            let waypointY = vase.y + perpY * sign * clearance * 1.5;
            robot.log("Vase avoidance active: routing via waypoint.");
            return [{x: waypointX, y: waypointY}, {x: targetX, y: targetY}];
        }

        return [{x: targetX, y: targetY}];
    }

    // Helper function to safely move in straight lines avoiding obstacles
    function* safeMove(targetX, targetY, targetZ) {
        let current = robot.tip();
        // Go up first if we are too low
        if (current.z < transitZ) {
            yield* robot.moveTo(current.x, current.y, transitZ);
        }
        
        let waypoints = getSafeTransitPath(current.x, current.y, targetX, targetY);
        for (let wp of waypoints) {
            yield* robot.moveTo(wp.x, wp.y, transitZ);
        }
        
        // Descend to target Z
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Loop until successfully stacked and verified
    for (let attempt = 0; attempt < 5; attempt++) {
        robot.log(`Attempt ${attempt + 1} to pick and stack.`);

        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        
        if (!block || !cup) {
            robot.log("Error: Could not find blue block or red cup.");
            yield* robot.open();
            continue;
        }

        // 1. Pick up the blue block
        yield* safeMove(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify if we actually caught the block
        let checkBlock = robot.see("blue_block");
        if (!checkBlock || checkBlock.z < 0.05) {
            robot.log("Block slipped or missed! Retrying grasp...");
            yield* robot.open();
            continue;
        }

        // 2. Re-locate the cup in case it moved
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost track of red cup!");
            yield* robot.open();
            break;
        }

        // Cup height is 10 cm (z ~ 0.10). Block is 4.4 cm.
        // Target drop height: cup top (0.10) + block half-height (0.022) + small safety margin = ~0.135
        let dropZ = 0.135;

        robot.log("Moving above red cup to stack...");
        yield* safeMove(cup.x, cup.y, transitZ);

        // Re-check cup position right before descending in case it was nudged/moved while approaching
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost track of red cup during approach!");
            yield* robot.open();
            break;
        }

        // Descend precisely to the latest cup position
        yield* robot.moveTo(cup.x, cup.y, transitZ); // align above
        yield* robot.moveTo(cup.x, cup.y, dropZ);

        // Open gripper to release block onto cup
        yield* robot.open();

        // Retract safely
        yield* robot.moveTo(cup.x, cup.y, transitZ);

        // 3. Verification step: Check if block is successfully stacked on the cup
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let dx = Math.abs(finalBlock.x - finalCup.x);
            let dy = Math.abs(finalBlock.y - finalCup.y);
            // Cup radius is ~3.1 cm (6.2cm wide). Block is 4.4 cm wide.
            // Strict verification: block must be close to cup center AND clearly elevated (> 0.08m)
            if (dx < 0.030 && dy < 0.030 && finalBlock.z > 0.08 && finalCup.z > 0.04) {
                robot.log("Verification passed: Block is stacked on the cup!");
                robot.log("task complete");
                robot.done();
                return;
            } else {
                robot.log(`Verification failed. dx=${dx.toFixed(3)}, dy=${dy.toFixed(3)}, blockZ=${finalBlock.z.toFixed(3)}. Retrying...`);
            }
        } else {
            robot.log("Verification failed: Could not see objects clearly. Retrying...");
        }
    }

    robot.log("Max attempts reached or task could not be verified safely.");
}
