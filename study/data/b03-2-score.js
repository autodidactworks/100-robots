function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup.");

    // Helper function for safe linear moves with retries/updates
    function* safeMove(x, y, z) {
        yield* robot.moveTo(x, y, z);
    }

    // 1. Initial check
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    if (!block || !cup) {
        robot.log("Error: Initial objects not found.");
        return;
    }

    yield* robot.open();

    // 2. Grasp the blue block with visual updates
    block = robot.see("blue_block") || block;
    let safeZ = 0.22;

    robot.log("Moving above blue block...");
    yield* safeMove(block.x, block.y, safeZ);

    block = robot.see("blue_block") || block;
    robot.log("Descending to block...");
    // Block is 4.4cm cube, center at ~0.022. Gripping around 0.025.
    yield* safeMove(block.x, block.y, 0.025);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Verify grasp: check tip Z relative to table, or just lift and check block still seen relative to tip.
    // If block slipped, robot.see("blue_block") might still return something, but let's re-verify after lifting.
    robot.log("Lifting block...");
    yield* safeMove(block.x, block.y, safeZ);

    let currentBlock = robot.see("blue_block");
    let tip = robot.tip();
    // If the block is successfully held, it should be right below the fingertips (~0.04m offset in Z).
    // If tip.z - currentBlock.z is way off, or block is missing, it slipped.
    let slipped = false;
    if (!currentBlock) {
        slipped = true;
    } else {
        let dz = tip.z - currentBlock.z;
        if (dz < 0.02 || dz > 0.09) {
            slipped = true;
        }
    }

    if (slipped) {
        robot.log("Block slipped! Retrying grasp...");
        yield* robot.open();
        block = robot.see("blue_block") || block;
        yield* safeMove(block.x, block.y, safeZ);
        yield* safeMove(block.x, block.y, 0.025);
        yield* robot.close();
        yield* safeMove(block.x, block.y, safeZ);
    }

    // 3. Navigate to red cup (handling dynamic movement)
    // Someone might move the cup, so we poll cup position right before placing.
    let vase = robot.see("glass_vase");
    
    // Use a high intermediate waypoint to clear vase (14cm tall) and cup (10cm tall)
    let transitZ = 0.26;
    
    // Re-check cup position
    cup = robot.see("red_cup") || cup;
    
    let midX = (block.x + cup.x) / 2;
    let midY = (block.y + cup.y) / 2;
    
    // Avoid glass vase if it's near the path
    if (vase) {
        // If vase is close to the straight-line path, push waypoint away from vase
        let distToVase = Math.hypot(midX - vase.x, midY - vase.y);
        if (distToVase < 0.15) {
            // Push perpendicular to vase
            midY += (vase.y > midY) ? -0.15 : 0.15;
        }
    }

    robot.log("Moving via high transit waypoint...");
    yield* safeMove(midX, midY, transitZ);

    // 4. Final approach to cup (re-locate cup to handle moving targets)
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Lost cup position! Searching...");
        // Fallback to initial cup or default search
        cup = { x: 0.4, y: 0.0, z: 0.1 }; 
    }

    robot.log("Moving above current cup position...");
    yield* safeMove(cup.x, cup.y, transitZ);

    // Cup top is ~0.10m. Block is 0.044m. Place gently just above cup top (~0.145m).
    let placeZ = 0.148;
    robot.log("Lowering onto cup...");
    yield* safeMove(cup.x, cup.y, placeZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    robot.log("Retracting...");
    yield* safeMove(cup.x, cup.y, transitZ);

    // 5. Final strict verification before calling done()
    // Check if the blue block is actually stacked successfully on the cup.
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        // Check if block XY is close to cup XY, and block Z is higher than cup top (cup is ~0.10 tall, block should be > 0.10)
        let xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        if (xyDist < 0.06 && finalBlock.z > 0.09 && finalBlock.z < 0.20) {
            robot.log("Verification successful: Block is stacked on cup.");
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: Stack condition not met.");
}
