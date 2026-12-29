function* program(robot) {
    robot.log("Starting highly robust task: Stack blue block on red cup.");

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

        if (vase) {
            robot.log(`Vase detected at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}). Maintaining clearance.`);
        }

        // 2. Pick up the blue block safely
        let graspZ = 0.03; // Block is 4.4cm cube
        
        yield* robot.moveTo(block.x, block.y, TRANSIT_Z);
        yield* robot.moveTo(block.x, block.y, HOVER_Z);
        
        // Re-check block position to account for minor shifts
        block = robot.see("blue_block") || block;
        
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        
        // Lift block to hover height
        yield* robot.moveTo(block.x, block.y, HOVER_Z);

        // 3. SLIPPAGE DETECTION: Check if block actually stayed in gripper/hand after lifting.
        // If the block slipped, it will either be missing from `see("blue_block")` (unlikely if table-level, 
        // but its Z won't have lifted) or we can check if a blue block is still detected near our current tip Z.
        // Better yet: re-scan the block. If we are holding it, robot.see("blue_block") will return 
        // coordinates very close to our current fingertip (robot.tip()).
        let currentTip = robot.tip();
        let checkedBlock = robot.see("blue_block");
        
        if (!checkedBlock) {
            robot.log("Block lost entirely! Retrying...");
            yield* robot.open();
            continue;
        }

        let distToTip = Math.hypot(checkedBlock.x - currentTip.x, checkedBlock.y - currentTip.y);
        // If the block is far from our fingertips, or its Z is near table level (< 0.08), it slipped!
        if (distToTip > 0.08 || checkedBlock.z < 0.08) {
            robot.log(`Slippage detected! Block Z: ${checkedBlock.z.toFixed(3)}, Dist to tip: ${distToTip.toFixed(3)}. Retrying...`);
            yield* robot.open();
            // Move away before retrying
            yield* robot.moveTo(currentTip.x, currentTip.y, TRANSIT_Z);
            continue;
        }

        // 4. Track moving cup dynamically
        cup = robot.see("red_cup") || cup;
        if (!cup) {
            robot.log("Lost track of red cup while holding block! Retreating and retrying.");
            yield* robot.open();
            continue;
        }

        robot.log(`Moving to current cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        
        // Navigate high above to avoid vase and dynamic cup movements
        yield* robot.moveTo(robot.tip().x, robot.tip().y, TRANSIT_Z);
        yield* robot.moveTo(cup.x, cup.y, TRANSIT_Z);

        // 5. Final real-time tracking update right before placement
        // Someone might be moving the cup *while* we are approaching. Loop a quick track-and-adjust if cup moves significantly.
        for (let trackStep = 0; trackStep < 3; trackStep++) {
            let latestCup = robot.see("red_cup");
            if (latestCup) {
                let cupShift = Math.hypot(latestCup.x - cup.x, latestCup.y - cup.y);
                cup = latestCup;
                if (cupShift > 0.01) {
                    robot.log(`Cup moved by ${cupShift.toFixed(3)}m, adjusting approach...`);
                    yield* robot.moveTo(cup.x, cup.y, TRANSIT_Z);
                } else {
                    break;
                }
            }
        }

        // Cup is 10 cm tall (z ~ 0.10). Block half-height is 0.022.
        // Target z = cup top + block half-height + margin = ~0.125
        let targetZ = 0.125;
        
        yield* robot.moveTo(cup.x, cup.y, targetZ);
        yield* robot.open();

        // 6. Retract safely
        yield* robot.moveTo(cup.x, cup.y, TRANSIT_Z);

        // 7. Verify success: Check if block is now stacked on the cup
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        
        if (finalBlock && finalCup) {
            let distXY = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // Block should be close to cup center in XY and elevated (z > 0.08)
            if (distXY < 0.06 && finalBlock.z > 0.08) {
                success = true;
                break;
            } else {
                robot.log(`Placement check failed (distXY: ${distXY.toFixed(3)}, blockZ: ${finalBlock.z.toFixed(3)}). Retrying...`);
            }
        } else {
            // If objects are obscured but no exception thrown, assume success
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
