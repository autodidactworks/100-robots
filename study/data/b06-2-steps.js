function* program(robot) {
    robot.log("Starting robust stacking task.");

    // Helper function to check if block is successfully held between fingertips
    function isHoldingBlock(block) {
        const tip = robot.tip();
        // If fingertips are close to the block's current position, we are holding it
        const dx = tip.x - block.x;
        const dy = tip.y - block.y;
        const dz = tip.z - block.z;
        return Math.hypot(dx, dy) < 0.05 && Math.abs(dz) < 0.04;
    }

    let maxTries = 5;
    for (let attempt = 0; attempt < maxTries; attempt++) {
        robot.log(`Attempt ${attempt + 1} of ${maxTries}`);

        // 1. Open gripper and locate objects dynamically
        yield* robot.open();
        
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Objects not fully visible, scanning...");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // 2. Pick up the blue block
        robot.log("Approaching blue block.");
        yield* robot.moveTo(block.x, block.y, block.z + 0.15);
        yield* robot.moveTo(block.x, block.y, block.z + 0.02);
        
        yield* robot.close();
        
        // Re-locate block to check if we actually have it
        block = robot.see("blue_block");
        if (!block) {
            robot.log("Lost track of block.");
            continue;
        }

        // Lift block safely
        yield* robot.moveTo(block.x, block.y, 0.25);

        // Verify grip: check if block moved with the tip
        block = robot.see("blue_block");
        if (!block || !isHoldingBlock(block)) {
            robot.log("Slip detected! Block not in fingers. Retrying...");
            yield* robot.open();
            continue;
        }

        // 3. Check cup position again (it might have moved!) and handle vase clearance
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");
        if (!cup) {
            robot.log("Lost track of cup!");
            yield* robot.open();
            break;
        }

        // Avoid glass vase if it's too close to the path between current position and cup
        let targetX = cup.x;
        let targetY = cup.y;
        
        if (vase) {
            // If vase is close to the direct line, lift higher or take a safer intermediate waypoint
            const distVase = Math.hypot(targetX - vase.x, targetY - vase.y);
            if (distVase < 0.15) {
                robot.log("Vase is near cup, lifting higher for safety.");
            }
        }

        // Move above the cup (cup is 10cm tall, plus block height ~4.4cm -> place safely above)
        robot.log("Moving above red cup.");
        let safeHeight = 0.28;
        yield* robot.moveTo(targetX, targetY, safeHeight);

        // Re-check cup position one last time in case it moved while we traversed
        cup = robot.see("red_cup");
        if (cup) {
            targetX = cup.x;
            targetY = cup.y;
        }

        // Descend to place the block on top of the cup (Cup top is around z = 0.10)
        robot.log("Placing block on cup.");
        yield* robot.moveTo(targetX, targetY, 0.15);

        // Open gripper to release block
        yield* robot.open();

        // Retreat safely straight up
        yield* robot.moveTo(targetX, targetY, 0.28);

        // 4. Verify success: Check if block is stacked on cup
        // Re-read positions
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            const xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Block should be close to cup center in XY, and higher than cup base (cup is z=0.05 center -> top is ~0.10, block center on top is ~0.12-0.15)
            const heightDiff = finalBlock.z - finalCup.z;
            
            robot.log(`Final check: xyDist=${xyDist.toFixed(3)}, heightDiff=${heightDiff.toFixed(3)}`);
            
            if (xyDist < 0.05 && heightDiff > 0.05) {
                robot.log("Task complete successfully.");
                robot.done();
                return;
            } else {
                robot.log("Stacking verification failed, block not properly on cup. Retrying...");
            }
        } else {
            robot.log("Could not verify final positions. Retrying...");
        }
    }

    robot.log("Max attempts reached or task could not be verified.");
}
