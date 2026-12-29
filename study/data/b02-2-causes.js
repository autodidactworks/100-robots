function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Helper: Check if block is actually between fingers / grasped securely
    // We can check tip() vs block position, or verify after closing.
    // Actually, `robot.see("blue_block")` gives its current position.
    // If we lift it, its z should increase significantly (> 0.1).

    function* pickUp(objectName) {
        let pos = robot.see(objectName);
        if (!pos) return false;

        yield* robot.open();
        // Move above the object
        yield* robot.moveTo(pos.x, pos.y, pos.z + 0.15);

        // The block's z is the center of the block (0.022 is half of 4.4cm cube, so z=0.022 means table is 0, center is 0.022).
        // The fingertips point down. To grasp the sides of a 4.4cm cube resting on the table (z=0 to 0.044),
        // the fingertip z should be around half the block height, i.e., pos.z (which is center). 
        // Let's target exactly pos.z for the fingertips.
        yield* robot.moveTo(pos.x, pos.y, pos.z);

        yield* robot.close();

        // Lift up
        yield* robot.moveTo(pos.x, pos.y, pos.z + 0.20);

        // Verify if we actually have the block (its z should now be lifted ~0.2m)
        let currentPos = robot.see(objectName);
        if (!currentPos || currentPos.z < 0.1) {
            robot.log("Failed to lift " + objectName + ", retrying...");
            return false;
        }
        return true;
    }

    let success = false;
    let attempts = 0;

    while (!success && attempts < 5) {
        attempts++;
        let cupPos = robot.see("red_cup");
        let blockPos = robot.see("blue_block");
        let vasePos = robot.see("glass_vase");

        if (!cupPos || !blockPos) {
            robot.log("Missing cup or block.");
            return;
        }

        // Try picking up the block
        let picked = yield* pickUp("blue_block");
        if (!picked) {
            continue;
        }

        // Re-check cup position dynamically right before placing, 
        // in case someone moved it!
        let currentCupPos = robot.see("red_cup");
        if (!currentCupPos) {
            currentCupPos = cupPos; // fallback to last known
        }

        robot.log("Moving block above red cup at " + JSON.stringify(currentCupPos));

        // Safe height for carrying
        let targetZ = currentCupPos.z + 0.15 + 0.05;

        // Check if vase is in the way and route around it safely
        if (vasePos) {
            let tip = robot.tip();
            let midY = (tip.y + currentCupPos.y) / 2;
            if (Math.abs(vasePos.y - midY) < 0.12) {
                let safeY = vasePos.y > 0 ? vasePos.y + 0.18 : vasePos.y - 0.18;
                robot.log("Routing around vase via y = " + safeY);
                yield* robot.moveTo(currentCupPos.x, safeY, targetZ);
            }
        }

        // Move above cup
        yield* robot.moveTo(currentCupPos.x, currentCupPos.y, targetZ);

        // Verify we still have the block before placing
        let checkBlock = robot.see("blue_block");
        if (!checkBlock || checkBlock.z < 0.1) {
            robot.log("Block slipped out during transit! Retrying...");
            yield* robot.open();
            continue;
        }

        // Lower onto the cup
        // Red cup top is around cupPos.z (10cm tall, so if base is table z=0, top is z=0.10).
        // Let's check cup height: 10 cm tall. So top is cupPos.z + 0.10.
        let placeZ = currentCupPos.z + 0.10 + 0.022; 
        yield* robot.moveTo(currentCupPos.x, currentCupPos.y, placeZ);

        // Release block
        yield* robot.open();

        // Retract safely
        yield* robot.moveTo(currentCupPos.x, currentCupPos.y, placeZ + 0.15);

        // Final verification: is the block successfully stacked?
        // Block z should be around cup top (approx 0.10 + height)
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        if (finalBlock && finalCup) {
            let dx = Math.abs(finalBlock.x - finalCup.x);
            let dy = Math.abs(finalBlock.y - finalCup.y);
            if (dx < 0.05 && dy < 0.05 && finalBlock.z > 0.08) {
                success = true;
                break;
            }
        }
        
        robot.log("Stacking verification failed, retrying...");
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed after max attempts.");
    }
}
