function* program(robot) {
    robot.log("Starting robust block-stacking task with strict verification.");

    // Helper function to check if the block is securely in the gripper.
    function isHoldingBlock() {
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        if (!currentBlock) return false;
        
        let dx = tip.x - currentBlock.x;
        let dy = tip.y - currentBlock.y;
        let dz = tip.z - currentBlock.z;
        let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        
        // The fingertips should be very close to the block center when held.
        // Also ensure the block z has been lifted off the table (> 0.05m)
        return dist < 0.07 && currentBlock.z > 0.04;
    }

    let maxAttempts = 3;
    let success = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        robot.log(`Attempt ${attempt} to grasp blue block.`);
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Cannot see blue block.");
            continue;
        }

        let hoverZ = 0.18;
        let graspZ = 0.022; // Center of 4.4cm cube when resting on table

        // Approach above block
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Update block position dynamically in case it shifted
        block = robot.see("blue_block") || block;
        yield* robot.moveTo(block.x, block.y, graspZ);

        // Close gripper
        yield* robot.close();
        
        // Settle grip
        yield* robot.moveTo(block.x, block.y, graspZ);

        // Lift block up
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify grip rigorously
        if (!isHoldingBlock()) {
            robot.log("Grip verification failed: block slipped or was missed. Retrying...");
            yield* robot.open();
            continue;
        }

        robot.log("Grip successful. Targeting red cup.");

        // Find the red cup dynamically
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost red cup! Using fallback position.");
            cup = { x: 0.4, y: 0, z: 0 };
        }

        // Check for vase to avoid knocking it over
        let vase = robot.see("glass_vase");
        if (vase) {
            let midY = (block.y + cup.y) / 2;
            if (Math.abs(vase.y - midY) < 0.12 && Math.abs(vase.x - (block.x + cup.x) / 2) < 0.15) {
                let safeY = vase.y > 0 ? vase.y - 0.22 : vase.y + 0.22;
                robot.log("Vase in the way, routing via safe waypoint.");
                yield* robot.moveTo(cup.x, safeY, hoverZ);
            }
        }

        // Continuously track cup position right up to placement in case someone moves it
        let finalCup = robot.see("red_cup") || cup;

        // Move above cup
        yield* robot.moveTo(finalCup.x, finalCup.y, hoverZ);

        // Cup height is 10cm (z = 0.10). Block height is 4.4cm. Stack top is around z = 0.145 - 0.155.
        let stackZ = 0.155;
        yield* robot.moveTo(finalCup.x, finalCup.y, stackZ);

        // Release block
        yield* robot.open();

        // Retreat safely straight up first to avoid snagging
        yield* robot.moveTo(finalCup.x, finalCup.y, hoverZ);

        // CRITICAL FIX: Wait briefly and perform a strict physical verification 
        // to ensure the block is actually resting on the cup and didn't fall off or miss.
        let checkBlock = robot.see("blue_block");
        let checkCup = robot.see("red_cup");

        if (checkBlock && checkCup) {
            let xyDist = Math.hypot(checkBlock.x - checkCup.x, checkBlock.y - checkCup.y);
            // Cup is 10cm tall. Block center when stacked is ~10cm + 2.2cm = 12.2cm (0.122m) up to ~0.15m.
            // Also check that it is no longer being held by the gripper (tip is away from block).
            let tip = robot.tip();
            let tipDistToBlock = Math.hypot(tip.x - checkBlock.x, tip.y - checkBlock.y, tip.z - checkBlock.z);
            
            if (checkBlock.z > 0.10 && checkBlock.z < 0.17 && xyDist < 0.05 && tipDistToBlock > 0.08) {
                robot.log("task complete");
                success = true;
                robot.done();
                return;
            } else {
                robot.log(`Verification failed: Block pos (z=${checkBlock.z.toFixed(3)}, dist=${xyDist.toFixed(3)}) not on cup.`);
            }
        } else {
            robot.log("Verification failed: Could not see block or cup after release.");
        }

        robot.log("Retrying attempt due to failed stack verification...");
    }

    if (!success) {
        robot.log("Failed to complete task successfully within attempt limit.");
    }
}
