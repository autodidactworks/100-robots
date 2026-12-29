function* program(robot) {
    robot.log("Starting reliable stacking task.");

    // Helper: Safely move to (x, y, z)
    function* safeMove(x, y, z) {
        yield* robot.moveTo(x, y, z);
    }

    let maxRetries = 3;
    let success = false;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        robot.log("Attempt " + (attempt + 1));

        // 1. Locate objects
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Missing block or cup. Retrying...");
            continue;
        }

        // 2. Pick up blue block
        yield* robot.open();

        // Move slightly higher and offset to ensure a clean vertical descent onto the block
        let approachZ = Math.max(block.z + 0.20, 0.25);
        yield* safeMove(block.x, block.y, approachZ);

        // Descend to grasp height. Block is 4.4cm cube (z center is 0.022 above table).
        // Grasping slightly above center or dead center works well with friction.
        let graspZ = block.z + 0.015;
        yield* safeMove(block.x, block.y, graspZ);

        yield* robot.close();

        // Lift straight up securely
        yield* safeMove(block.x, block.y, approachZ);

        // Verify pickup: Check if block moved up with the hand
        let blockCheck = robot.see("blue_block");
        if (!blockCheck || blockCheck.z < 0.08) {
            robot.log("Block failed to lift or slipped. Retrying...");
            yield* robot.open();
            continue;
        }

        // 3. Re-locate cup & vase dynamically (cup might have moved!)
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");

        if (!cup) {
            robot.log("Lost red cup! Dropping block and retrying...");
            yield* robot.open();
            continue;
        }

        // 4. Safe transit planning to avoid knocking over the vase or cup prematurely
        // Vase is 14 cm tall (z ~ 0.14). Cup is 10 cm tall (z ~ 0.10).
        // Transit height must safely clear both: at least 0.25m or higher.
        let transitZ = 0.28;

        let currentTip = robot.tip();

        // If vase exists, check if it's dangerously close to our direct path
        if (vase) {
            // Compute midpoint between current position and cup
            let midX = (currentTip.x + cup.x) / 2;
            let midY = (currentTip.y + cup.y) / 2;

            // If the vase is near the direct line, route around it via Y offset
            let distToVase = Math.hypot(vase.x - midX, vase.y - midY);
            if (distToVase < 0.18) {
                let safeY = vase.y > 0 ? vase.y + 0.18 : vase.y - 0.18;
                robot.log("Routing around vase via safe Y waypoint: " + safeY);
                yield* safeMove(currentTip.x, safeY, transitZ);
                yield* safeMove(cup.x, safeY, transitZ);
            }
        }

        // Move to a high intermediate point directly above the cup
        yield* safeMove(cup.x, cup.y, transitZ);

        // 5. Final approach and placement
        // Cup top is at cup.z + 0.10 (since cup is 10 cm tall).
        // Block is 4.4 cm tall (half is 0.022).
        // Target Z for placing: cup top + half block + tiny safety clearance
        let placeZ = cup.z + 0.10 + 0.025;

        // Final check on cup position right before descending
        let finalCup = robot.see("red_cup");
        if (finalCup) {
            cup = finalCup;
            placeZ = cup.z + 0.10 + 0.025;
        }

        // Descend carefully onto the cup
        yield* safeMove(cup.x, cup.y, placeZ);

        // Open gripper to release block
        yield* robot.open();

        // Retract straight up safely before checking
        yield* safeMove(cup.x, cup.y, transitZ);

        // 6. Verification: Check if block is successfully stacked on the cup
        let finalBlock = robot.see("blue_block");
        let verifyCup = robot.see("red_cup");

        if (finalBlock && verifyCup) {
            let dx = Math.abs(finalBlock.x - verifyCup.x);
            let dy = Math.abs(finalBlock.y - verifyCup.y);
            // Block bottom should be around cup.z + 0.10, meaning block center z should be ~ cup.z + 0.10 + 0.022
            let expectedBlockZ = verifyCup.z + 0.10 + 0.022;
            let dz = Math.abs(finalBlock.z - expectedBlockZ);

            robot.log(`Check: dx=${dx.toFixed(3)}, dy=${dy.toFixed(3)}, dz=${dz.toFixed(3)}`);

            if (dx < 0.05 && dy < 0.05 && dz < 0.04) {
                success = true;
                break;
            } else {
                robot.log("Stacking verification failed. Retrying...");
            }
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to stack block successfully within retry limit.");
    }
}
