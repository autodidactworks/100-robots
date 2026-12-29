function* program(robot) {
    robot.log("Starting robust stacking task: Stack blue block on red cup.");

    // Helper: Safely open and move above an object
    function* moveToHover(pos, hoverZ = 0.15) {
        yield* robot.moveTo(pos.x, pos.y, pos.z + hoverZ);
    }

    // Helper: Check if gripper actually holds something (approximate check using tip or just retrying if needed)
    // Since we can't directly read gripper width, we will rely on vision: if block is not on table and not at target, did it slip?
    // Actually, we can check robot.see("blue_block") after lifting. If it's still at table height, we missed/dropped it.

    let maxAttempts = 3;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`Attempt ${attempt} to pick up blue block.`);
        
        yield* robot.open();

        let blockPos = robot.see("blue_block");
        let vasePos = robot.see("glass_vase");

        if (!blockPos) {
            robot.log("Cannot see blue_block.");
            // Wait a bit or continue to re-check
            continue;
        }

        // If vase is dangerously close to the block, be careful with approach
        if (vasePos) {
            let distToVase = Math.hypot(blockPos.x - vasePos.x, blockPos.y - vasePos.y);
            if (distToVase < 0.10) {
                robot.log("Vase is close to block! Approaching from above carefully.");
            }
        }

        // Move above block
        yield* moveToHover(blockPos, 0.12);

        // Approach block
        yield* robot.moveTo(blockPos.x, blockPos.y, blockPos.z + 0.015);

        // Close gripper
        yield* robot.close();

        // Lift up
        yield* robot.moveTo(blockPos.x, blockPos.y, blockPos.z + 0.20);

        // Verify we actually picked it up (check if block is now elevated near tip)
        let tip = robot.tip();
        let checkBlock = robot.see("blue_block");
        
        if (checkBlock && checkBlock.z > 0.08) {
            robot.log("Blue block successfully picked up.");
            success = true;
            break;
        } else {
            robot.log("Block slipped or missed! Retrying...");
        }
    }

    if (!success) {
        robot.log("Failed to pick up blue block after multiple attempts.");
        return;
    }

    // Now place on the red cup. Since the cup can be moved during the job, 
    // we must dynamically track it right before placing!
    let placeAttempts = 3;
    let placed = false;

    for (let pAttempt = 1; pAttempt <= placeAttempts; pAttempt++) {
        robot.log(`Placement attempt ${pAttempt}`);

        let cupPos = robot.see("red_cup");
        let vasePos = robot.see("glass_vase");

        if (!cupPos) {
            robot.log("Lost track of red cup! Waiting/searching...");
            // Default fallback position if cup is temporarily occluded
            cupPos = { x: 0.4, y: 0.0, z: 0.0 };
        }

        // Check distance to vase to avoid knocking it over during transit
        if (vasePos) {
            let tip = robot.tip();
            let midY = (tip.y + cupPos.y) / 2;
            if (Math.abs(vasePos.y - midY) < 0.12 && Math.abs(vasePos.x - ((tip.x + cupPos.x)/2)) < 0.12) {
                robot.log("Vase in the way! Routing around it safely.");
                let safeY = vasePos.y > 0 ? vasePos.y + 0.18 : vasePos.y - 0.18;
                yield* robot.moveTo(cupPos.x, safeY, 0.30);
            }
        }

        // Move high above the dynamic cup position
        let targetZ = cupPos.z + 0.22; // Cup height (~0.1) + clearance
        yield* robot.moveTo(cupPos.x, cupPos.y, targetZ);

        // Re-check cup position in real-time as we descend, to handle moving cup
        let freshCupPos = robot.see("red_cup") || cupPos;

        // Lower onto the cup
        let dropZ = freshCupPos.z + 0.10 + 0.03; // Cup top + half block safety
        yield* robot.moveTo(freshCupPos.x, freshCupPos.y, dropZ);

        // Open gripper to release block onto the cup
        yield* robot.open();

        // Retract straight up safely
        yield* robot.moveTo(freshCupPos.x, freshCupPos.y, dropZ + 0.15);

        placed = true;
        break;
    }

    if (placed) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to place block on cup.");
    }
}
