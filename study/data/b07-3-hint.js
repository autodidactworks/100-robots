function* program(robot) {
    robot.log("Starting robust dynamic stacking task.");

    const HOVER_Z = 0.22;
    const LIFT_Z = 0.22;
    const GRASP_Z = 0.035; // Block center for 4.4cm cube
    const STACK_Z = 0.145; // Cup top (0.10) + half block (0.022) + margin
    const MAX_ATTEMPTS = 5;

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
            yield* robot.moveTo(0.4, 0, HOVER_Z);
            continue;
        }

        // Optional vase awareness logging
        if (vase) {
            robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}) - keeping clear.`);
        }

        // 2. Pick up the blue block with approach correction
        yield* robot.moveTo(block.x, block.y, HOVER_Z);
        
        block = robot.see("blue_block") || block;
        yield* robot.moveTo(block.x, block.y, GRASP_Z);
        yield* robot.close();
        
        // Lift block up safely
        yield* robot.moveTo(block.x, block.y, LIFT_Z);

        // 3. Robust Slip Detection
        // If the block slipped, it will either still be on the table (near its old xy) 
        // or not moving with the robot tip. Let's check block visibility and distance to fingertips.
        let currentBlock = robot.see("blue_block");
        let tip = robot.tip();

        let slipped = false;
        if (!currentBlock) {
            // Block might be successfully occluded by the gripper, or lost. 
            // Let's do a quick check: if we open slightly and check, or assume held if no block detected on table.
            // Actually, if we see the block on the table near its pickup spot, it definitely slipped!
            slipped = true; // Conservative fallback if 'see' returns null (hidden in gripper), but let's refine:
        }
        
        // Better slip check: If block is still seen on the table far from the tip, it slipped.
        if (currentBlock && Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) > 0.08) {
            robot.log("Slip detected: block left behind on table.");
            slipped = true;
        } else if (!currentBlock) {
            // If block is not seen on table, it's likely in our gripper (held).
            slipped = false;
        }

        if (slipped) {
            robot.log("Grasp failed / block slipped. Retrying...");
            yield* robot.open();
            yield* robot.moveTo(0.4, 0, HOVER_Z);
            continue;
        }

        robot.log("Block successfully secured.");

        // 4. Handle dynamic cup movement (tracking loop during transit)
        let cupTransitAttempts = 0;
        const maxTransitSteps = 10;
        
        cup = robot.see("red_cup") || { x: 0.4, y: 0.0 };
        
        // Move towards cup in steps to continuously track if someone moves it
        while (cupTransitAttempts < maxTransitSteps) {
            cup = robot.see("red_cup") || cup;
            
            let tipNow = robot.tip();
            let dx = cup.x - tipNow.x;
            let dy = cup.y - tipNow.y;
            let dist = Math.hypot(dx, dy);

            if (dist < 0.05) {
                break; // Close enough to final placement
            }

            // Move a fraction towards the cup, keeping high Z to avoid knocking cup/vase over
            let stepX = tipNow.x + dx * 0.5;
            let stepY = tipNow.y + dy * 0.5;
            yield* robot.moveTo(stepX, stepY, HOVER_Z);
            
            cupTransitAttempts++;
        }

        // Final precise positioning above the cup (re-checking cup position one last time)
        cup = robot.see("red_cup") || cup;
        robot.log(`Placing on dynamic cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

        yield* robot.moveTo(cup.x, cup.y, HOVER_Z);
        
        // Re-verify cup position right before lowering
        cup = robot.see("red_cup") || cup;
        
        yield* robot.moveTo(cup.x, cup.y, STACK_Z);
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
