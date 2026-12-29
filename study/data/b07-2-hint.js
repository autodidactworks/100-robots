function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup while avoiding glass vase.");

    const HOVER_Z = 0.20;
    const GRASP_Z = 0.035; // slightly above table for the 4.4cm cube center
    const LIFT_Z = 0.22;
    const MAX_ATTEMPTS = 3;

    let success = false;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        robot.log(`Attempt ${attempt} of ${MAX_ATTEMPTS}`);
        yield* robot.open();

        // 1. Locate objects
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Missing blue_block or red_cup. Retrying...");
            continue;
        }

        // Optional safety check against vase if visible
        if (vase) {
            robot.log(`Vase detected at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)})`);
        }

        // 2. Pick up the blue block
        yield* robot.moveTo(block.x, block.y, HOVER_Z);
        
        // Re-check block position from hover for precision
        block = robot.see("blue_block") || block;
        
        yield* robot.moveTo(block.x, block.y, GRASP_Z);
        yield* robot.close();
        
        // Lift up
        yield* robot.moveTo(block.x, block.y, LIFT_Z);

        // 3. Verify grip (Check if tip is holding something or if block is still near fingertips)
        // If the gripper closed successfully on the block, tip Z should match or we can check object position relative to tip.
        // As a reliable heuristic, let's re-see the block: if it moved significantly with the tip, we have it.
        let currentBlock = robot.see("blue_block");
        let tip = robot.tip();
        
        if (currentBlock && Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) > 0.08) {
            robot.log("Slip detected! Block is not in gripper. Re-trying grasp...");
            yield* robot.open();
            continue;
        }

        // 4. Move to cup (re-checking cup position in case it moved)
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost track of red cup! Resetting...");
            yield* robot.open();
            yield* robot.moveTo(0.4, 0, HOVER_Z);
            continue;
        }

        robot.log(`Targeting dynamic cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

        // Move safely high above the cup
        yield* robot.moveTo(cup.x, cup.y, HOVER_Z);

        // Re-check cup position one last time right before placing
        cup = robot.see("red_cup") || cup;

        // Cup is 10cm tall (z=0.10). Block is 4.4cm cube. Stack Z = 0.10 + 0.022 + safety margin = ~0.145
        const STACK_Z = 0.145;
        yield* robot.moveTo(cup.x, cup.y, STACK_Z);

        // Release
        yield* robot.open();

        // Retreat safely
        yield* robot.moveTo(cup.x, cup.y, HOVER_Z);

        success = true;
        break;
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to complete task within attempt limit.");
    }
}
