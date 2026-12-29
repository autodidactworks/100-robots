function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Helper function to safely approach and grasp an object with retry logic
    function* pickUp(objectName) {
        let maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            let pos = robot.see(objectName);
            if (!pos) {
                robot.log("Cannot find " + objectName);
                return false;
            }

            robot.log("Picking up " + objectName + " (Attempt " + attempt + ") at " + JSON.stringify(pos));

            // Open gripper
            yield* robot.open();

            // Move above the object (z + 0.15 for safety)
            yield* robot.moveTo(pos.x, pos.y, pos.z + 0.15);

            // Move down to the object
            let graspZ = pos.z + 0.02; // Close to table level for the 4.4cm block
            yield* robot.moveTo(pos.x, pos.y, graspZ);

            // Close gripper
            yield* robot.close();

            // Lift up
            yield* robot.moveTo(pos.x, pos.y, pos.z + 0.20);

            // Verify if we actually have the block by checking tip vs block position, 
            // or simply check if the block's current position is close to the robot's fingertips!
            let currentBlockPos = robot.see(objectName);
            let tip = robot.tip();
            
            if (currentBlockPos && Math.hypot(currentBlockPos.x - tip.x, currentBlockPos.y - tip.y) < 0.08) {
                robot.log("Successfully grasped " + objectName);
                return true;
            } else {
                robot.log("Block slipped or wasn't gripped! Retrying...");
                yield* robot.open();
            }
        }
        return false;
    }

    // Main execution loop with verification
    let success = false;
    let maxTotalAttempts = 2;

    for (let mainAttempt = 1; mainAttempt <= maxTotalAttempts; mainAttempt++) {
        // Step 1: Pick up the blue block
        let picked = yield* pickUp("blue_block");
        if (!picked) {
            robot.log("Failed to pick up blue block after multiple attempts.");
            return;
        }

        // Step 2: Dynamically re-locate cup right before placing (handles cup moving during the job!)
        let cupPos = robot.see("red_cup");
        let vasePos = robot.see("glass_vase");

        if (!cupPos) {
            robot.log("Lost track of red cup!");
            return;
        }

        robot.log("Current red cup position: " + JSON.stringify(cupPos));

        // Target height above cup: Cup is 10cm tall (z ~ 0.05 + 0.05 center = 0.10 top), 
        // block is 4.4cm cube. Place gently right on top.
        let placeZ = cupPos.z + 0.05 + 0.022 + 0.02; // cup top + half block + clearance
        let transitZ = 0.30; // High safe transit height

        // Safety route around the glass vase if it's near the direct path
        let tip = robot.tip();
        if (vasePos) {
            let midY = (tip.y + cupPos.y) / 2;
            if (Math.abs(vasePos.y - midY) < 0.12 && Math.abs(vasePos.x - (tip.x + cupPos.x)/2) < 0.15) {
                let safeY = vasePos.y > 0 ? vasePos.y + 0.18 : vasePos.y - 0.18;
                robot.log("Routing around vase via safe Y = " + safeY);
                yield* robot.moveTo((tip.x + cupPos.x) / 2, safeY, transitZ);
            }
        }

        // Move above cup at high clearance
        yield* robot.moveTo(cupPos.x, cupPos.y, transitZ);

        // Re-check cup position one last time in case it moved while we were traveling
        let finalCupPos = robot.see("red_cup") || cupPos;

        // Lower onto the cup precisely
        yield* robot.moveTo(finalCupPos.x, finalCupPos.y, finalCupPos.z + 0.07 + 0.022);

        // Open gripper to release block
        yield* robot.open();

        // Retract safely straight up
        yield* robot.moveTo(finalCupPos.x, finalCupPos.y, finalCupPos.z + 0.25);

        // VERIFICATION: Check if block is actually stacked on the cup (close xy, higher z)
        let verifyBlock = robot.see("blue_block");
        let verifyCup = robot.see("red_cup");

        if (verifyBlock && verifyCup) {
            let dx = Math.abs(verifyBlock.x - verifyCup.x);
            let dy = Math.abs(verifyBlock.y - verifyCup.y);
            let dz = verifyBlock.z - verifyCup.z;

            robot.log(`Verification - dx: ${dx.toFixed(3)}, dy: ${dy.toFixed(3)}, dz: ${dz.toFixed(3)}`);

            // Block should be roughly centered above the cup (dx, dy < 0.04) and higher up (dz > 0.08)
            if (dx < 0.05 && dy < 0.05 && dz > 0.07) {
                robot.log("Stacking verified successfully!");
                success = true;
                break;
            } else {
                robot.log("Stacking verification failed. Block missed cup or fell. Retrying...");
            }
        } else {
            robot.log("Could not verify positions, retrying...");
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed after all attempts.");
    }
}
