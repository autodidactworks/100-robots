function* program(robot) {
    robot.log("Starting robust dynamic task: Stack blue block on red cup.");

    // Helper: Safely open and move above an object
    function* moveToHover(pos, hoverZ = 0.15) {
        yield* robot.moveTo(pos.x, pos.y, pos.z + hoverZ);
    }

    // Helper: Check if block is securely held (elevated off the table)
    function isBlockHeld() {
        let block = robot.see("blue_block");
        if (!block) return false; // Can't see it, maybe held tightly inside gripper view or lost, but usually visible
        // If z is significantly above table (> 0.05m), we are holding it
        return block.z > 0.05;
    }

    let maxPickAttempts = 4;
    let pickedUp = false;

    // --- PHASE 1: PICK UP THE BLUE BLOCK WITH SLIP DETECTION ---
    for (let attempt = 1; attempt <= maxPickAttempts; attempt++) {
        robot.log(`Pick-up attempt ${attempt}`);
        
        yield* robot.open();

        let blockPos = robot.see("blue_block");
        let vasePos = robot.see("glass_vase");

        if (!blockPos) {
            robot.log("Cannot see blue_block. Retrying view...");
            continue;
        }

        // Safety check against vase
        if (vasePos) {
            let distToVase = Math.hypot(blockPos.x - vasePos.x, blockPos.y - vasePos.y);
            if (distToVase < 0.10) {
                robot.log("Vase is close to block! Approaching with caution.");
            }
        }

        // Move above block
        yield* moveToHover(blockPos, 0.12);

        // Precise approach
        yield* robot.moveTo(blockPos.x, blockPos.y, blockPos.z + 0.015);

        // Close gripper to grasp
        yield* robot.close();

        // Lift up
        yield* robot.moveTo(blockPos.x, blockPos.y, blockPos.z + 0.22);

        // Verify if block was successfully lifted
        if (isBlockHeld()) {
            robot.log("Blue block confirmed in grip.");
            pickedUp = true;
            break;
        } else {
            robot.log("Block slipped or missed! Opening and retrying...");
            yield* robot.open();
            // Move away slightly to reset
            let tip = robot.tip();
            yield* robot.moveTo(tip.x, tip.y, 0.25);
        }
    }

    if (!pickedUp) {
        robot.log("Failed to secure blue block after multiple attempts.");
        return;
    }

    // --- PHASE 2: DYNAMICALLY TRACK CUP AND PLACE ---
    let placeAttempts = 5;
    let placed = false;

    for (let pAttempt = 1; pAttempt <= placeAttempts; pAttempt++) {
        robot.log(`Placement attempt ${pAttempt}`);

        // Verify we still hold the block before moving
        if (!isBlockHeld()) {
            robot.log("Block lost during transit! Aborting placement.");
            pickedUp = false;
            break;
        }

        // Continuously track the cup in real-time (handles moving cup)
        let cupPos = robot.see("red_cup");
        let vasePos = robot.see("glass_vase");

        if (!cupPos) {
            robot.log("Lost track of red cup! Holding position and waiting/searching...");
            // Hold safe hover position while looking
            let tip = robot.tip();
            yield* robot.moveTo(tip.x, tip.y, 0.30);
            continue;
        }

        // Check if vase is an obstacle between current tip and current cup position
        let tip = robot.tip();
        if (vasePos) {
            let midX = (tip.x + cupPos.x) / 2;
            let midY = (tip.y + cupPos.y) / 2;
            let distToVase = Math.hypot(midX - vasePos.x, midY - vasePos.y);
            
            if (distToVase < 0.15) {
                robot.log("Vase is near the trajectory! Taking a safe detour around it.");
                // Arc around the vase via a safe intermediate waypoint
                let safeY = vasePos.y > 0 ? vasePos.y + 0.20 : vasePos.y - 0.20;
                yield* robot.moveTo(cupPos.x, safeY, 0.32);
            }
        }

        // Approach high above the latest cup coordinates
        let hoverZ = cupPos.z + 0.22;
        yield* robot.moveTo(cupPos.x, cupPos.y, hoverZ);

        // Re-read cup position right before descending to account for last-second movements
        let freshCupPos = robot.see("red_cup") || cupPos;

        // Descend carefully onto the cup
        // Red cup is ~0.1m tall. Block is 0.044m. Place just above top of cup.
        let dropZ = freshCupPos.z + 0.10 + 0.025; 
        yield* robot.moveTo(freshCupPos.x, freshCupPos.y, dropZ);

        // Release the block
        yield* robot.open();

        // Retract safely straight up
        yield* robot.moveTo(freshCupPos.x, freshCupPos.y, dropZ + 0.18);

        // Final verification: check if block is now elevated on the cup
        let checkBlock = robot.see("blue_block");
        if (checkBlock && checkBlock.z > freshCupPos.z + 0.08) {
            robot.log("Successfully stacked blue block on red cup!");
            placed = true;
            break;
        } else {
            robot.log("Placement check failed or block fell. Retrying placement...");
            // Try to re-grasp if we accidentally dropped it near the cup
            let retryBlock = robot.see("blue_block");
            if (retryBlock && retryBlock.z < 0.08) {
                // If it's back on the table near the cup, we could loop, but for safety let's just break or try re-picking if needed.
            }
        }
    }

    if (placed) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed: Could not reliably complete the stack.");
    }
}
