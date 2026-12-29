function* program(robot) {
    robot.log("Starting reliable stacking task.");

    // Helper for safe moves
    function* safeMove(x, y, z) {
        yield* robot.moveTo(x, y, z);
    }

    // 1. Initial observation
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing block or cup at start.");
        return;
    }

    yield* robot.open();

    // 2. Grasp the blue block robustly
    let approachZ = 0.22;
    robot.log("Moving above blue block...");
    yield* safeMove(block.x, block.y, approachZ);

    // Re-acquire block position in case of slight shifts
    block = robot.see("blue_block") || block;

    robot.log("Descending to block...");
    // Block is 4.4cm cube. Center is at block.z (approx 0.022). Grip at z = 0.025.
    yield* safeMove(block.x, block.y, 0.025);

    robot.log("Closing gripper...");
    yield* robot.close();

    robot.log("Lifting block...");
    yield* safeMove(block.x, block.y, approachZ);

    // Verify grasp: check if block is detected and properly positioned relative to fingertips
    let tip = robot.tip();
    let currentBlock = robot.see("blue_block");
    let slipped = false;

    if (!currentBlock) {
        slipped = true;
    } else {
        let dz = tip.z - currentBlock.z;
        // When held properly, fingertips are above the block. Tip Z - Block Z should be ~0.04m.
        if (dz < 0.015 || dz > 0.08) {
            slipped = true;
        }
    }

    if (slipped) {
        robot.log("Block slip detected! Retrying grasp...");
        yield* robot.open();
        block = robot.see("blue_block") || block;
        yield* safeMove(block.x, block.y, approachZ);
        yield* safeMove(block.x, block.y, 0.025);
        yield* robot.close();
        yield* safeMove(block.x, block.y, approachZ);
    }

    // 3. Transit phase with dynamic cup tracking and vase avoidance
    // Someone might move the cup, so we continuously track cup position.
    let transitZ = 0.26;

    // Get latest cup position
    cup = robot.see("red_cup") || cup;

    // Plan transit waypoint to avoid glass vase if present
    let midX = (block.x + cup.x) / 2;
    let midY = (block.y + cup.y) / 2;

    if (vase) {
        // If vase is close to the direct line between start and cup, push waypoint away from vase
        let distToVase = Math.hypot(midX - vase.x, midY - vase.y);
        if (distToVase < 0.16) {
            // Push Y away from vase.y
            midY += (vase.y > midY) ? -0.18 : 0.18;
        }
    }

    robot.log("Moving via transit waypoint...");
    yield* safeMove(midX, midY, transitZ);

    // 4. Dynamic Cup Approach & Placement
    // Re-check cup position right before final approach because it might be moving!
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Warning: Lost cup visibility, using last known position.");
        cup = { x: 0.4, y: 0.0, z: 0.1 };
    }

    robot.log("Moving directly above current cup position...");
    yield* safeMove(cup.x, cup.y, transitZ);

    // Cup is 10cm tall (z ~ 0.10). Block is 4.4cm. 
    // Place gently just above cup top to ensure it lands stably without knocking it over.
    let placeZ = 0.146; 
    robot.log("Lowering onto cup...");
    yield* safeMove(cup.x, cup.y, placeZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* safeMove(cup.x, cup.y, transitZ);

    // 5. Strict Verification Loop
    // Wait a brief moment / re-check to ensure stacking is stable and successful.
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        // Cup is ~0.10 high, block should now be sitting on top (z between 0.10 and 0.18) and aligned in XY (< 0.05m)
        if (xyDist < 0.05 && finalBlock.z > 0.095 && finalBlock.z < 0.18) {
            robot.log("Verification passed: Blue block successfully stacked on red cup.");
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: Stack criteria not met. Ending without completion call.");
}
