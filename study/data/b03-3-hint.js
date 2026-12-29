function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup.");

    yield* robot.open();

    // 1. Initial perception
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue block or red cup at start.");
        return;
    }

    let approachZ = 0.22;
    let safeTransitZ = 0.28;

    // Helper: Check if block is securely held near the fingertips
    function isBlockHeld() {
        let b = robot.see("blue_block");
        let tip = robot.tip();
        if (!b) return false;
        // If the block's z coordinate is high (lifted off the table) and close to the fingertips
        let distXY = Math.hypot(b.x - tip.x, b.y - tip.y);
        return (b.z > 0.12 && distXY < 0.06);
    }

    // 2. Grasp the blue block with robust retry logic
    let grabbed = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
        robot.log(`Grasp attempt ${attempt} for blue block...`);
        
        // Re-read block position dynamically
        block = robot.see("blue_block") || block;

        yield* robot.moveTo(block.x, block.y, approachZ);
        yield* robot.moveTo(block.x, block.y, 0.024);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, approachZ);

        if (isBlockHeld()) {
            grabbed = true;
            robot.log("Block successfully grasped and verified.");
            break;
        } else {
            robot.log("Block slip detected or failed grasp. Opening and retrying...");
            yield* robot.open();
        }
    }

    if (!grabbed) {
        robot.log("Failed to grasp blue block after multiple attempts.");
        return;
    }

    // 3. Transit to cup area while avoiding the glass vase
    // If vase is present, compute a safe detour in XY to avoid knocking it over.
    let transitX = cup.x;
    let transitY = cup.y;
    
    if (vase) {
        let distToVase = Math.hypot(transitX - vase.x, transitY - vase.y);
        // If vase is close to the direct line/destination, offset waypoint away from vase
        if (distToVase < 0.12) {
            robot.log("Glass vase is too close to cup target! Routing around it.");
            // Push transit position away from vase along the Y or X axis
            transitY += (transitY >= vase.y) ? 0.08 : -0.08;
        }
    }

    robot.log("Moving via safe high transit...");
    yield* robot.moveTo(0.30, 0.0, safeTransitZ);
    yield* robot.moveTo(transitX, transitY, safeTransitZ);

    // 4. Dynamic Cup Tracking & Placement Loop
    // Someone might move the cup while we are moving. We repeatedly check cup position and adjust.
    let placed = false;
    for (let trackingAttempt = 0; trackingAttempt < 3; trackingAttempt++) {
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Warning: Lost track of red cup, using last known coordinates.");
            break;
        }

        robot.log(`Tracking cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}). Finalizing approach.`);

        // Double check vase proximity at current cup location
        vase = robot.see("glass_vase");
        let dropX = cup.x;
        let dropY = cup.y;
        if (vase && Math.hypot(dropX - vase.x, dropY - vase.y) < 0.10) {
            robot.log("Vase near moving cup! Shifting drop offset slightly.");
            dropY += (dropY >= vase.y) ? 0.06 : -0.06;
        }

        // Move directly above updated cup location
        yield* robot.moveTo(dropX, dropY, safeTransitZ);

        // Verify block is still held before descending to place
        if (!isBlockHeld()) {
            robot.log("Error: Block slipped out of gripper during transit!");
            return;
        }

        // Cup is 10cm tall (z ~ 0.10), block is 4.4cm. Place gently around z = 0.155.
        let placeZ = 0.155;
        yield* robot.moveTo(dropX, dropY, placeZ);

        // Release block onto cup
        yield* robot.open();

        // Retract safely straight up
        yield* robot.moveTo(dropX, dropY, safeTransitZ);

        placed = true;
        break;
    }

    if (placed) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to place block on cup securely.");
    }
}
