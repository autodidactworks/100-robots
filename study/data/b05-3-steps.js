function* program(robot) {
    robot.log("Starting safe task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // 1. Locate objects initially
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    let approachZ = 0.22;
    let graspZ = 0.035;

    // Helper function to check if path to target avoids the glass vase (simple clearance check)
    // Glass vase radius is ~2.6cm, height 14cm. We should stay away from its (x,y) if z < 0.15.
    function getSafeWaypoint(targetX, targetY, targetZ) {
        if (vase) {
            let distToVase = Math.hypot(targetX - vase.x, targetY - vase.y);
            // If target is too close to the vase horizontally and we are low, shift away
            if (distToVase < 0.12 && targetZ < 0.16) {
                // Push target slightly away from vase along the vector connecting vase to target
                let dx = targetX - vase.x;
                let dy = targetY - vase.y;
                let len = Math.hypot(dx, dy) || 0.001;
                let safeX = vase.x + (dx / len) * 0.15;
                let safeY = vase.y + (dy / len) * 0.15;
                return { x: safeX, y: safeY, z: targetZ };
            }
        }
        return { x: targetX, y: targetY, z: targetZ };
    }

    // 2. Approach and grasp the blue block safely
    let safeStart = getSafeWaypoint(block.x, block.y, approachZ);
    yield* robot.moveTo(safeStart.x, safeStart.y, safeStart.z);

    block = robot.see("blue_block") || block;
    let safeGrasp = getSafeWaypoint(block.x, block.y, graspZ);
    yield* robot.moveTo(safeGrasp.x, safeGrasp.y, safeGrasp.z);

    yield* robot.close();

    // Lift straight up safely high to clear any obstacles/cups
    yield* robot.moveTo(safeGrasp.x, safeGrasp.y, 0.25);

    // 3. Move to the red cup and stack with strict verification and loop limits
    let maxAttempts = 2; // Keep attempts low to avoid thrashing and knocking over vases/cups
    let stackedSuccessfully = false;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Lost track of red cup.");
            break;
        }

        robot.log(`Targeting red cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

        // Move high above the cup first
        let safeCupApproach = getSafeWaypoint(cup.x, cup.y, 0.25);
        yield* robot.moveTo(safeCupApproach.x, safeCupApproach.y, safeCupApproach.z);

        // Re-check cup position right before descending
        cup = robot.see("red_cup") || cup;

        // Place precisely above the cup rim (cup is 10cm tall, center z=0.05, rim is ~0.10. Place at 0.15)
        let placeZ = 0.15;
        let safeCupPlace = getSafeWaypoint(cup.x, cup.y, placeZ);
        yield* robot.moveTo(safeCupPlace.x, safeCupPlace.y, safeCupPlace.z);

        // Open gripper to release block
        yield* robot.open();

        // Retract upwards safely
        yield* robot.moveTo(safeCupPlace.x, safeCupPlace.y, 0.25);

        // 4. Verification step: Check if block is successfully stacked on the cup.
        // DO NOT attempt to re-grasp if failed, because blind re-grasping knocks things over. 
        // Only call done if verification actually passes!
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let horizontalDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Cup radius is ~3.1cm. Block is successfully on top if close horizontally and elevated (z > 0.10)
            if (horizontalDist < 0.06 && finalBlock.z > 0.09) {
                robot.log("Verification passed: Block is stacked on the cup!");
                stackedSuccessfully = true;
                break;
            } else {
                robot.log(`Verification failed (dist: ${horizontalDist.toFixed(2)}, blockZ: ${finalBlock.z.toFixed(2)}).`);
                // If it failed because block is still accessible and we have attempts left, we could try once more,
                // but checking if we are holding it or if it's on table. If it's on table, avoid re-trying blindly to prevent vase collisions.
                break; 
            }
        } else {
            break;
        }
    }

    // Only call robot.done() if we actually verified success, preventing false completions.
    if (stackedSuccessfully) {
        robot.log("Task complete.");
        robot.done();
    } else {
        robot.log("Task finished without positive verification. Not calling done to avoid failure.");
    }
}
