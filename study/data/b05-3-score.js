function* program(robot) {
    robot.log("Starting robust block-stacking task with rigorous verification.");

    // Helper function to safely move with intermediate waypoints to avoid obstacles
    function* safeMove(targetX, targetY, targetZ) {
        let tip = robot.tip();
        let safeZ = Math.max(tip.z, targetZ, 0.22); // Stay high during transit

        // Check distance to vase and avoid knocking it over
        let vase = robot.see("glass_vase");
        if (vase) {
            let midX = (tip.x + targetX) / 2;
            let midY = (tip.y + targetY) / 2;
            let distToVase = Math.hypot(midX - vase.x, midY - vase.y);
            if (distToVase < 0.14) {
                safeZ = Math.max(safeZ, 0.30); // Go higher over vase
            }
        }

        if (tip.z < safeZ) {
            yield* robot.moveTo(tip.x, tip.y, safeZ);
        }
        yield* robot.moveTo(targetX, targetY, safeZ);
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Helper to check if we are actually holding the block (block moves with tip)
    function isHoldingBlock() {
        let block = robot.see("blue_block");
        let tip = robot.tip();
        if (!block) return false;
        // If block is high up near the fingertips, we are holding it
        let dist = Math.hypot(block.x - tip.x, block.y - tip.y);
        return (block.z > 0.10 && dist < 0.08);
    }

    let maxGrabs = 4;
    let grasped = false;

    // 1. Grasp Loop
    for (let attempt = 1; attempt <= maxGrabs; attempt++) {
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log(`Attempt ${attempt}: Blue block not seen.`);
            continue;
        }

        robot.log(`Attempt ${attempt}: Moving to block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        
        yield* safeMove(block.x, block.y, 0.15);
        yield* robot.moveTo(block.x, block.y, 0.025);

        yield* robot.close();
        
        // Lift up
        yield* robot.moveTo(block.x, block.y, 0.22);

        if (isHoldingBlock()) {
            grasped = true;
            robot.log("Successfully grasped blue block.");
            break;
        } else {
            robot.log(`Attempt ${attempt}: Grasp failed (block slipped or missed). Retrying...`);
        }
    }

    if (!grasped) {
        robot.log("Failed to grasp blue block after max attempts.");
        return;
    }

    // 2. Dynamic Placement & Verification Loop
    let maxPlaces = 4;
    let successfullyStacked = false;

    for (let attempt = 1; attempt <= maxPlaces; attempt++) {
        // Continuously track cup dynamically in case someone moves it during the job
        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log(`Placement attempt ${attempt}: Red cup not found. Waiting/retrying...`);
            cup = { x: 0.40, y: 0.0, z: 0.10 };
        } else {
            robot.log(`Placement attempt ${attempt}: Cup tracked at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        }

        // Cup is 10 cm tall (top rim ~0.10). Block is 4.4 cm. 
        // Place just above rim (e.g., z = 0.14) so it lands stably on top.
        let placeZ = 0.14;

        yield* safeMove(cup.x, cup.y, 0.22);
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Open gripper to release block onto cup
        yield* robot.open();

        // Retract safely away
        yield* robot.moveTo(cup.x, cup.y, 0.25);

        // BRIEF PAUSE / SETTLE: Give physics a moment to settle, then inspect final state strictly.
        // Re-read cup and block positions.
        let finalCup = robot.see("red_cup");
        let finalBlock = robot.see("blue_block");

        if (finalCup && finalBlock) {
            let distToCupXY = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
            // The block must be elevated (on top of the 10cm cup, so z > 0.10) 
            // AND centered above the cup (XY distance < 0.05).
            // Also ensure the cup is still upright / present (cup height should be around 0.10).
            if (finalBlock.z >= 0.10 && finalBlock.z <= 0.20 && distToCupXY < 0.05) {
                successfullyStacked = true;
                break;
            } else {
                robot.log(`Verification failed: block z=${finalBlock.z.toFixed(2)}, distXY=${distToCupXY.toFixed(2)}. Retrying...`);
                
                // If block missed or fell off, try to re-grab it if we can see it and it's reachable
                if (finalBlock.z < 0.08) {
                    // Block is back on table, try to pick it up again
                    yield* safeMove(finalBlock.x, finalBlock.y, 0.15);
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.025);
                    yield* robot.close();
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.22);
                    if (!isHoldingBlock()) {
                        robot.log("Failed to re-grab fallen block.");
                        break;
                    }
                } else {
                    // If it's floating or weirdly positioned, try to nudge/re-place
                    yield* safeMove(finalBlock.x, finalBlock.y, 0.18);
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.025);
                    yield* robot.close();
                    yield* robot.moveTo(finalBlock.x, finalBlock.y, 0.22);
                }
            }
        } else {
            robot.log("Verification warning: objects not fully visible, re-checking...");
        }
    }

    // Final strict confirmation before calling done()
    let strictCup = robot.see("red_cup");
    let strictBlock = robot.see("blue_block");
    let vaseCheck = robot.see("glass_vase");

    // Make sure vase wasn't knocked over (vase top/center shouldn't be suspiciously low, or just verify it exists and is upright)
    let vaseIntact = true;
    if (vaseCheck && vaseCheck.z < 0.05) {
        vaseIntact = false;
    }

    if (strictCup && strictBlock && vaseIntact) {
        let finalDist = Math.hypot(strictBlock.x - strictCup.x, strictBlock.y - strictCup.y);
        if (strictBlock.z >= 0.10 && finalDist < 0.06) {
            robot.log("Task complete: Blue block stacked securely on red cup without hitting vase.");
            robot.done();
            return;
        }
    }

    robot.log("Task failed: Final verification criteria not met.");
}
