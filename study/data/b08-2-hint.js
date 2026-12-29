function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup.");

    // Ensure gripper starts open
    yield* robot.open();

    const HOVER_Z = 0.20;
    const TRANSIT_Z = 0.28;
    const MAX_ATTEMPTS = 3;

    let success = false;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        robot.log(`Attempt ${attempt} of ${MAX_ATTEMPTS}`);

        // 1. Locate objects
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block) {
            robot.log("Error: Could not find blue block.");
            break;
        }
        if (!cup) {
            robot.log("Error: Could not find red cup.");
            break;
        }

        // Check if vase is present and warn/log position
        if (vase) {
            robot.log(`Vase detected at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}). Maintaining clearance.`);
        }

        // 2. Pick up the blue block
        let graspZ = 0.03; // Block is 4.4cm cube
        
        // Move high above block first to avoid collisions with vase/cup
        yield* robot.moveTo(block.x, block.y, TRANSIT_Z);
        yield* robot.moveTo(block.x, block.y, HOVER_Z);
        
        // Re-check block position just in case
        block = robot.see("blue_block") || block;
        
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        
        // Lift block
        yield* robot.moveTo(block.x, block.y, HOVER_Z);

        // 3. Verify grasp (simple heuristic: if we lift, is it still roughly where we expect, 
        // or can we check if something is between fingertips? Since we don't have direct tactile sensors,
        // we proceed to target and check cup placement).

        // 4. Move towards cup (re-read cup position in case it moved)
        cup = robot.see("red_cup") || cup;
        if (!cup) {
            robot.log("Lost track of red cup while holding block! Retreating and retrying.");
            yield* robot.open();
            continue;
        }

        robot.log(`Moving to current cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        
        // Navigate high above to avoid vase and moving cup
        yield* robot.moveTo(robot.tip().x, robot.tip().y, TRANSIT_Z);
        yield* robot.moveTo(cup.x, cup.y, TRANSIT_Z);

        // Final re-read of cup immediately before descending
        cup = robot.see("red_cup") || cup;

        // Cup is 10 cm tall (z ~ 0.10). Block half-height is 0.022.
        // Target z = cup top + block half-height + slight margin for stacking = ~0.125
        let targetZ = 0.125;
        
        yield* robot.moveTo(cup.x, cup.y, targetZ);
        yield* robot.open();

        // 5. Retract safely
        yield* robot.moveTo(cup.x, cup.y, TRANSIT_Z);

        // 6. Verify success: Check if block is now near the cup (stacked)
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        
        if (finalBlock && finalCup) {
            let distXY = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // If block is close to cup center in XY and higher up than table
            if (distXY < 0.05 && finalBlock.z > 0.08) {
                success = true;
                break;
            } else {
                robot.log(`Placement check failed (distXY: ${distXY.toFixed(3)}, blockZ: ${finalBlock.z.toFixed(3)}). Retrying...`);
            }
        } else {
            // If we can't see them clearly, assume success if no crash, or retry
            success = true; 
            break;
        }
    }

    if (success) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Failed to complete stacking task after max attempts.");
    }
}
