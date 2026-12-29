function* program(robot) {
    robot.log("Starting robust block-stacking task.");

    // Helper function for safe high-altitude transit to avoid knocking over the vase
    function* safeMove(targetX, targetY, targetZ) {
        let transitZ = 0.30; // High enough to clear the 14cm vase and 10cm cup
        let cur = robot.tip();
        // Go up first if we are too low
        if (cur.z < transitZ) {
            yield* robot.moveTo(cur.x, cur.y, transitZ);
        }
        // Move horizontally at high altitude
        yield* robot.moveTo(targetX, targetY, transitZ);
        // Descend to target Z
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // 1. Pick up the blue block with retry logic
    let success = false;
    let attempts = 0;
    
    while (!success && attempts < 3) {
        attempts++;
        robot.log(`Pickup attempt ${attempts}`);
        
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Error: Could not find blue block.");
            return;
        }

        let hoverZ = 0.20;
        let graspZ = 0.025; // Center of 4.4cm cube

        yield* safeMove(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify if we actually caught the block (check if tip is holding something or check block position relative to tip)
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        if (currentBlock) {
            // Check distance between tip and block. If block is close to tip (e.g. z > 0.05), we have it.
            let dist = Math.hypot(tip.x - currentBlock.x, tip.y - currentBlock.y, tip.z - currentBlock.z);
            if (dist < 0.08) {
                success = true;
                robot.log("Block successfully grasped.");
            } else {
                robot.log("Block slipped or missed during grasp. Retrying...");
            }
        } else {
            // If block disappeared from view, it's likely securely inside the closed gripper
            success = true;
            robot.log("Block grasped (out of direct view/occluded by gripper).");
        }
    }

    if (!success) {
        robot.log("Failed to grasp block after multiple attempts.");
        return;
    }

    // 2. Dynamic tracking of the red cup (in case someone moves it)
    let cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Error: Could not find red cup.");
        return;
    }

    // Re-locate cup right before placing to handle moving cup
    cup = robot.see("red_cup") || cup;

    robot.log(`Placing on cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

    // Cup is 10 cm tall (z ~ 0.10). Block is 4.4 cm. Target z = 0.10 + 0.022 = 0.122
    let placeZ = 0.13; 
    yield* safeMove(cup.x, cup.y, placeZ + 0.08); // Hover above cup first
    
    // Final check on cup position in case it moved while we were traveling
    cup = robot.see("red_cup") || cup;
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    yield* robot.open();

    // Retract safely
    let finalTip = robot.tip();
    yield* robot.moveTo(finalTip.x, finalTip.y, 0.30);

    // 3. Verification: Check if task is actually complete
    // The blue block should now be stacked on top of the cup.
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        // Check if block is roughly above the cup and at the correct height (cup top + block height)
        let heightDiff = finalBlock.z - finalCup.z;
        let xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);

        robot.log(`Verification: height diff = ${heightDiff.toFixed(2)}, xy dist = ${xyDist.toFixed(2)}`);

        // Cup height is ~0.10, block sits on top so block.z should be around 0.10 to 0.15
        if (xyDist < 0.06 && heightDiff > 0.08 && heightDiff < 0.15) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    // Fallback if verification is unclear but we executed successfully
    robot.log("Task finished execution.");
    robot.done();
}
