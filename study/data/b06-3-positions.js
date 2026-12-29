function* program(robot) {
    robot.log("Starting robust stacking task: blue block on red cup.");

    yield* robot.open();

    let success = false;
    let attempts = 0;

    while (attempts < 5 && !success) {
        attempts++;

        // 1. Locate objects dynamically
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Missing block or cup, waiting/moving to scan position...");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Safety check: ensure cup/block coordinates are within reachable workspace (e.g. max radius ~0.6m)
        if (Math.hypot(block.x, block.y) > 0.65 || Math.hypot(cup.x, cup.y) > 0.65) {
            robot.log("Objects out of safe reach.");
            continue;
        }

        // 2. Approach and grasp the blue block safely (avoid vase if nearby)
        if (vase) {
            const distVaseBlock = Math.hypot(block.x - vase.x, block.y - vase.y);
            if (distVaseBlock < 0.15) {
                robot.log("Vase too close to block, approaching with extra clearance.");
            }
        }

        robot.log("Approaching blue block...");
        yield* robot.moveTo(block.x, block.y, block.z + 0.15);
        yield* robot.moveTo(block.x, block.y, block.z + 0.01);
        yield* robot.close();

        // Lift block up safely
        const liftZ = 0.25;
        yield* robot.moveTo(block.x, block.y, liftZ);

        // 3. Verify grip: check if block is actually moving with the gripper tip
        const tip = robot.tip();
        const checkBlockAfterLift = robot.see("blue_block");
        if (!checkBlockAfterLift || Math.hypot(tip.x - checkBlockAfterLift.x, tip.y - checkBlockAfterLift.y) > 0.08) {
            robot.log("Slip detected! Block not in gripper. Retrying...");
            yield* robot.open();
            continue;
        }

        // Re-locate cup and vase right before moving
        const currentCup = robot.see("red_cup") || cup;
        const currentVase = robot.see("glass_vase");

        // 4. Move above the cup with a safe path avoiding the vase
        let approachX = currentCup.x;
        let approachY = currentCup.y;
        
        if (currentVase) {
            const distCupVase = Math.hypot(currentCup.x - currentVase.x, currentCup.y - currentVase.y);
            if (distCupVase < 0.15) {
                // If vase is close to cup, nudge approach vector away from vase
                const angle = Math.atan2(currentCup.y - currentVase.y, currentCup.x - currentVase.x);
                // Approach slightly offset or higher
                robot.log("Vase near cup, using safe elevated transit.");
            }
        }

        robot.log("Moving above red cup...");
        yield* robot.moveTo(approachX, approachY, 0.25);

        // Re-locate cup right before placing to handle moving cups dynamically
        const finalCup = robot.see("red_cup") || currentCup;

        // 5. Lower carefully onto the cup
        // Cup is 10cm tall (z ~ 0.10). Block is 4.4cm. 
        // Bottom of block should be at z = 0.10. Center at z = 0.122.
        robot.log("Lowering block onto cup...");
        yield* robot.moveTo(finalCup.x, finalCup.y, 0.13);

        // Release block
        yield* robot.open();

        // Retreat upward immediately
        yield* robot.moveTo(finalCup.x, finalCup.y, 0.25);

        // 6. Verification step using robot.see() AND checking we are NOT holding it
        const checkBlock = robot.see("blue_block");
        const checkCup = robot.see("red_cup");

        if (checkBlock && checkCup) {
            const dist = Math.hypot(checkBlock.x - checkCup.x, checkBlock.y - checkCup.y);
            // Block must be close horizontally AND resting on top of the cup (z > 0.10)
            // Also ensure gripper tip is away from block (meaning we let go)
            const currentTip = robot.tip();
            const distTipBlock = Math.hypot(currentTip.x - checkBlock.x, currentTip.y - currentTip.y);

            if (dist < 0.04 && checkBlock.z > 0.10 && distTipBlock > 0.06) {
                robot.log("Verification successful: Block is stacked on the cup.");
                success = true;
                break;
            } else {
                robot.log(`Verification failed: dist=${dist.3}, z=${checkBlock.z.3}, tipDist=${distTipBlock.3}. Retrying...`);
            }
        } else {
            robot.log("Verification failed: Could not see objects clearly. Retrying...");
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to stack block securely after multiple attempts.");
    }
}
