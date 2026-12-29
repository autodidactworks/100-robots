function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    function* pickUp(objectName) {
        let pos = robot.see(objectName);
        if (!pos) return false;

        yield* robot.open();
        // Move above the object safely
        yield* robot.moveTo(pos.x, pos.y, pos.z + 0.15);

        // Grasping height for the 4.4cm cube (z ranges from 0 to 0.044, center at 0.022)
        // Targeting pos.z directly centres fingers on the cube.
        yield* robot.moveTo(pos.x, pos.y, pos.z);

        yield* robot.close();

        // Lift up
        yield* robot.moveTo(pos.x, pos.y, pos.z + 0.20);

        // Verify we actually have the block
        let currentPos = robot.see(objectName);
        if (!currentPos || currentPos.z < 0.1) {
            robot.log("Failed to lift " + objectName);
            return false;
        }
        return true;
    }

    let success = false;
    let attempts = 0;

    while (!success && attempts < 3) {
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

        // Re-check cup position dynamically right before placing, in case it moved!
        let currentCupPos = robot.see("red_cup");
        if (!currentCupPos) {
            currentCupPos = cupPos; 
        }

        robot.log("Moving block above red cup at " + JSON.stringify(currentCupPos));

        // Move with a slow/safe height trajectory. 
        // To prevent slip, keep movement direct and avoid aggressive lateral speeds if possible, 
        // but since we only have moveTo, let's make sure we lift high enough before traversing.
        // Already lifted to z + 0.20 during pickUp.
        
        let transitZ = Math.max(currentCupPos.z + 0.25, robot.tip().z);

        // Check if vase is in the way and route around it safely
        if (vasePos) {
            let tip = robot.tip();
            let midY = (tip.y + currentCupPos.y) / 2;
            if (Math.abs(vasePos.y - midY) < 0.15) {
                let safeY = vasePos.y > 0 ? vasePos.y + 0.20 : vasePos.y - 0.20;
                robot.log("Routing around vase via y = " + safeY);
                // Go via intermediate waypoint to avoid vase
                yield* robot.moveTo(currentCupPos.x, safeY, transitZ);
            }
        }

        // Move above cup at safe transit height
        yield* robot.moveTo(currentCupPos.x, currentCupPos.y, transitZ);

        // Verify we still have the block before committing to lower/place
        let checkBlock = robot.see("blue_block");
        if (!checkBlock || checkBlock.z < 0.1) {
            robot.log("Block slipped out during transit! Retrying...");
            yield* robot.open();
            // Move away from cup area to safe observation/retry spot to avoid knocking cup over
            yield* robot.moveTo(currentCupPos.x, currentCupPos.y + 0.20, 0.25);
            continue;
        }

        // Lower onto the cup (Red cup is 10cm tall, so top is currentCupPos.z + 0.10)
        let placeZ = currentCupPos.z + 0.10 + 0.022; 
        yield* robot.moveTo(currentCupPos.x, currentCupPos.y, placeZ);

        // Release block
        yield* robot.open();

        // Retract safely straight up
        yield* robot.moveTo(currentCupPos.x, currentCupPos.y, placeZ + 0.15);

        // Final verification: is the block successfully stacked?
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        if (finalBlock && finalCup) {
            let dx = Math.abs(finalBlock.x - finalCup.x);
            let dy = Math.abs(finalBlock.y - finalCup.y);
            // Block should be centered on cup and sitting on top of it (~0.10+ height)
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
