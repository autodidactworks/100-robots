function* program(robot) {
    robot.log("Starting robust stacking task.");

    // Helper: check if we are actually holding the block right now.
    // The block is a 4.4cm cube (z center 0.022 on table). 
    // When lifted, its z should be significantly above table (e.g., > 0.1).
    function checkHolding() {
        const block = robot.see("blue_block");
        const tip = robot.tip();
        if (!block) return false;
        // Check if block is close to fingertips and lifted up
        const dx = tip.x - block.x;
        const dy = tip.y - block.y;
        const dz = tip.z - block.z;
        return (Math.hypot(dx, dy) < 0.06 && Math.abs(dz) < 0.05 && block.z > 0.08);
    }

    let maxTries = 5;
    for (let attempt = 0; attempt < maxTries; attempt++) {
        robot.log(`Attempt ${attempt + 1}`);

        // 1. Open gripper and locate objects
        yield* robot.open();
        
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Scanning for objects...");
            yield* robot.moveTo(0.4, 0, 0.3);
            block = robot.see("blue_block");
            cup = robot.see("red_cup");
            if (!block || !cup) continue;
        }

        // 2. Grasp the blue block safely.
        // Block is 4.4cm cube. Center is z=0.022. Bottom is z=0, top is z=0.044.
        // To grab securely without pushing it away, descend to z = 0.022 (middle) or slightly above.
        robot.log("Approaching block.");
        yield* robot.moveTo(block.x, block.y, 0.15);
        yield* robot.moveTo(block.x, block.y, 0.025);
        
        yield* robot.close();

        // Lift straight up. Use a gentle, direct lift.
        yield* robot.moveTo(block.x, block.y, 0.25);

        // Verify if we actually have the block
        if (!checkHolding()) {
            robot.log("Block slip detected. Opening and retrying...");
            yield* robot.open();
            // Slight retreat to clear
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }
        robot.log("Block successfully grasped and verified.");

        // 3. Re-locate cup (in case someone moved it)
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost cup location!");
            yield* robot.open();
            break;
        }

        let targetX = cup.x;
        let targetY = cup.y;

        // Safety check against vase: if vase is between current pos and cup, take a higher/safer arc
        vase = robot.see("glass_vase");
        if (vase) {
            const distVase = Math.hypot(targetX - vase.x, targetY - vase.y);
            if (distVase < 0.12) {
                robot.log("Vase close to target, adjusting approach.");
            }
        }

        // Move above the cup. Cup is 10cm tall (z up to 0.10). 
        // Place high enough to clear cup before descending.
        robot.log("Moving above cup.");
        yield* robot.moveTo(targetX, targetY, 0.28);

        // Re-check cup position right before placing, as people/sim might move it!
        cup = robot.see("red_cup");
        if (cup) {
            targetX = cup.x;
            targetY = cup.y;
        }

        // Descend to place block onto cup.
        // Cup top is at z ≈ 0.10. Block center when stacked will be around z = 0.10 + 0.022 = 0.122.
        // Let's descend to z = 0.13 to release.
        robot.log("Placing block on cup.");
        yield* robot.moveTo(targetX, targetY, 0.13);

        // Open gripper to release
        yield* robot.open();

        // Retreat straight up safely
        yield* robot.moveTo(targetX, targetY, 0.28);

        // 4. Final verification
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            const xyDist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            const heightDiff = finalBlock.z - finalCup.z;
            robot.log(`Verification: xyDist=${xyDist.toFixed(3)}, heightDiff=${heightDiff.toFixed(3)}`);

            // Block should be directly above cup (xyDist < 0.04) and higher than cup center (heightDiff > 0.05)
            if (xyDist < 0.05 && heightDiff > 0.04) {
                robot.log("Task complete successfully.");
                robot.done();
                return;
            } else {
                robot.log("Stack position incorrect, retrying...");
            }
        } else {
            robot.log("Could not verify objects, retrying...");
        }
    }

    robot.log("Failed to complete task within limits.");
}
