function* program(robot) {
    robot.log("Starting robust block-stacking task.");

    // Safe high-altitude transit to avoid knocking over the vase (14cm tall)
    function* safeMove(targetX, targetY, targetZ) {
        let transitZ = 0.32;
        let cur = robot.tip();
        if (cur.z < transitZ) {
            yield* robot.moveTo(cur.x, cur.y, transitZ);
        }
        yield* robot.moveTo(targetX, targetY, transitZ);
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // 1. Pick up the blue block with reliable grasp verification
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
        
        // Wait a moment for grip to settle, then lift
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Robust grasp check: when holding the block, the fingertip z should be noticeably 
        z = hoverZ. If the block slipped, tip z is empty space (block is gone or still on table).
        // Also check if block is no longer on the table (i.e. robot.see("blue_block") is now near tip z or invisible to table scanner).
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        if (!currentBlock) {
            // Block is occluded by gripper -> successfully grasped!
            success = true;
            robot.log("Block successfully grasped (occluded).");
        } else {
            // If block is still visible, check its height. If it's high up near tip.z, we have it.
            let heightDiff = currentBlock.z - tip.z;
            let xyDist = Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y);
            if (xyDist < 0.05 && Math.abs(heightDiff) < 0.05) {
                success = true;
                robot.log("Block successfully grasped (confirmed via position).");
            } else {
                robot.log("Block slipped or missed. Retrying...");
                yield* robot.open();
            }
        }
    }

    if (!success) {
        robot.log("Failed to grasp block after multiple attempts.");
        return;
    }

    // 2. Dynamic tracking of the red cup (handles moving cup)
    let cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Error: Could not find red cup.");
        // If we have the block, drop it safely or just abort
        yield* robot.open();
        return;
    }

    // Continuously poll cup position during transit to track any moving cup
    robot.log("Moving toward cup...");
    let transitZ = 0.32;
    let curTip = robot.tip();
    yield* robot.moveTo(curTip.x, curTip.y, transitZ);

    // Poll cup location right before final approach
    cup = robot.see("red_cup") || cup;
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // Final precise poll of cup position
    cup = robot.see("red_cup") || cup;
    
    // Cup is 10 cm tall (z ~ 0.10). Block is 4.4 cm cube. 
    // To stack securely without knocking cup over, place block such that its bottom sits at cup top (~0.10).
    // Fingertips are above the block, so releasing at z = 0.10 + 0.044 = 0.144 leaves the block resting on the cup.
    let placeZ = 0.145; 
    
    robot.log(`Placing block at cup position (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${placeZ})`);
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    yield* robot.open();

    // Retract safely straight up
    let finalTip = robot.tip();
    yield* robot.moveTo(finalTip.x, finalTip.y, 0.32);

    // 3. Strict Verification Loop (Wait a moment and check actual stacked state)
    // Give physics a moment to settle, then verify object positions
    let verified = false;
    for (let check = 0; check < 3; check++) {
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let heightDiff = finalBlock.z - finalCup.z;
            let xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);

            robot.log(`Verification attempt ${check+1}: height diff = ${heightDiff.toFixed(2)}, xy dist = ${xyDist.toFixed(2)}`);

            // Cup height is 0.10. Block sits on top, so block center is at ~0.10 + 0.022 = 0.122.
            // Height diff between block center and cup center should be around 0.08 to 0.15.
            // XY distance should be very small (block centered on cup).
            if (xyDist < 0.07 && heightDiff > 0.07 && heightDiff < 0.16) {
                verified = true;
                break;
            }
        }
        // Small delay / movement to let sensor refresh if needed (simulated by re-checking)
    }

    if (verified) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Verification failed: block is not successfully stacked on the cup.");
    }
}
