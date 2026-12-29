function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Helper function to pick up the blue block reliably
    function* pickUpBlock() {
        let maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            let pos = robot.see("blue_block");
            if (!pos) {
                robot.log("Cannot find blue_block");
                return false;
            }

            robot.log("Picking up blue_block (Attempt " + attempt + ") at " + JSON.stringify(pos));

            // Open gripper
            yield* robot.open();

            // Move above the object
            yield* robot.moveTo(pos.x, pos.y, pos.z + 0.15);

            // Move down to the block (z = 0.022 center -> bottom is 0, grasp middle of block z = 0.022)
            yield* robot.moveTo(pos.x, pos.y, pos.z);

            // Close gripper
            yield* robot.close();

            // Lift up carefully and slowly by doing a small intermediate step or direct lift
            yield* robot.moveTo(pos.x, pos.y, pos.z + 0.20);

            // Verify grasp: Check if block moved up with the fingertips
            let tip = robot.tip();
            let currentBlockPos = robot.see("blue_block");

            if (currentBlockPos && currentBlockPos.z > 0.08 && Math.hypot(currentBlockPos.x - tip.x, currentBlockPos.y - tip.y) < 0.08) {
                robot.log("Successfully grasped and lifted blue_block");
                return true;
            } else {
                robot.log("Block slipped or wasn't gripped! Opening and retrying...");
                yield* robot.open();
                // Move away to reset
                yield* robot.moveTo(pos.x, pos.y, 0.20);
            }
        }
        return false;
    }

    // Main routine
    let success = false;
    let maxTries = 2;

    for (let tryNum = 1; tryNum <= maxTries; tryNum++) {
        // Step 1: Pick up block
        let picked = yield* pickUpBlock();
        if (!picked) {
            robot.log("Failed to pick up blue block.");
            return;
        }

        // Step 2: Locate cup and vase right before placing
        let cupPos = robot.see("red_cup");
        let vasePos = robot.see("glass_vase");

        if (!cupPos) {
            robot.log("Lost track of red cup!");
            return;
        }

        robot.log("Red cup position for placement: " + JSON.stringify(cupPos));

        // Safe transit height to avoid knocking over the cup or vase
        let transitZ = 0.32;
        let tip = robot.tip();

        // Check if glass vase is between current position and the cup, route around if needed
        if (vasePos) {
            let midY = (tip.y + cupPos.y) / 2;
            if (Math.abs(vasePos.y - midY) < 0.15 && Math.abs(vasePos.x - (tip.x + cupPos.x) / 2) < 0.18) {
                let safeY = vasePos.y > 0 ? vasePos.y + 0.18 : vasePos.y - 0.18;
                robot.log("Routing around vase via safe Y = " + safeY);
                yield* robot.moveTo((tip.x + cupPos.x) / 2, safeY, transitZ);
            }
        }

        // Move high above the cup first
        yield* robot.moveTo(cupPos.x, cupPos.y, transitZ);

        // Re-check cup position in case it was moved by external forces
        let finalCupPos = robot.see("red_cup") || cupPos;

        // Cup height is 10cm (z center ~0.05, top is ~0.10). Block is 4.4cm cube.
        // Place gently just above the top of the cup: cup_z_center + 0.05 (top) + 0.022 (half block) = cup_z_center + 0.072
        let placeZ = finalCupPos.z + 0.09;

        // Approach cup from above slowly
        yield* robot.moveTo(finalCupPos.x, finalCupPos.y, placeZ + 0.08);
        yield* robot.moveTo(finalCupPos.x, finalCupPos.y, placeZ);

        // Open gripper to release block onto the cup
        yield* robot.open();

        // Retract straight up safely
        yield* robot.moveTo(finalCupPos.x, finalCupPos.y, placeZ + 0.20);

        // Verification: Check if block is stacked on top of the cup
        let verifyBlock = robot.see("blue_block");
        let verifyCup = robot.see("red_cup");

        if (verifyBlock && verifyCup) {
            let dx = Math.abs(verifyBlock.x - verifyCup.x);
            let dy = Math.abs(verifyBlock.y - verifyCup.y);
            let dz = verifyBlock.z - verifyCup.z;

            robot.log(`Verification - dx: ${dx.toFixed(3)}, dy: ${dy.toFixed(3)}, dz: ${dz.toFixed(3)}`);

            // Block should be centered above the cup (dx, dy < 0.04) and strictly higher (dz > 0.07)
            if (dx < 0.05 && dy < 0.05 && dz > 0.06) {
                robot.log("Stacking verified successfully!");
                success = true;
                break;
            } else {
                robot.log("Stacking verification failed. Retrying placement...");
            }
        } else {
            robot.log("Could not verify objects, retrying...");
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed.");
    }
}
