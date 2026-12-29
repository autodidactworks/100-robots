function* program(robot) {
    robot.log("Starting robust stacking task: blue block on red cup.");

    // Ensure gripper starts open
    yield* robot.open();

    // Settle / read initial positions
    for (let i = 0; i < 3; i++) {
        yield* robot.moveTo(0.4, 0, 0.3);
    }

    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    if (!block || !cup) {
        robot.log("Error: Initial objects not found.");
        return;
    }

    const hoverHeight = 0.18;
    const graspHeight = 0.022; // half of 4.4 cm block

    // --- GRASP PHASE ---
    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, block.z + hoverHeight);

    block = robot.see("blue_block") || block;
    yield* robot.moveTo(block.x, block.y, graspHeight);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Lift block
    block = robot.see("blue_block") || block;
    yield* robot.moveTo(block.x, block.y, block.z + hoverHeight);

    // --- SLIPPAGE CHECK & RETRY LOOP ---
    // If the block slipped out of fingers, robot.see("blue_block") will show it back on the table (low z) 
    // or we can verify relative to the fingertips.
    let currentBlock = robot.see("blue_block");
    let tip = robot.tip();

    if (!currentBlock || currentBlock.z < 0.05 || Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) > 0.08) {
        robot.log("Block slipped or failed grasp! Retrying grasp...");
        yield* robot.open();
        
        // Re-locate block
        currentBlock = robot.see("blue_block");
        if (currentBlock) {
            yield* robot.moveTo(currentBlock.x, currentBlock.y, currentBlock.z + hoverHeight);
            yield* robot.moveTo(currentBlock.x, currentBlock.y, graspHeight);
            yield* robot.close();
            yield* robot.moveTo(currentBlock.x, currentBlock.y, currentBlock.z + hoverHeight);
        }
    }

    // --- DYNAMIC CUP TRACKING & PLACEMENT PHASE ---
    // The cup may move during the entire job. We must continually track it up to the moment of release.
    robot.log("Moving toward cup with continuous tracking...");
    
    for (let step = 0; step < 6; step++) {
        cup = robot.see("red_cup") || cup;
        
        let targetX = cup.x;
        let targetY = cup.y;
        let targetZ = 0.30 - (step * 0.04); // Smoothly step down towards the cup
        
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Final precise approach using real-time cup position right before release
    cup = robot.see("red_cup") || cup;
    const cupTopZ = cup.z + 0.10 + 0.022; // Cup height (0.10) + block half-height (0.022)

    robot.log("Lowering onto cup dynamically...");
    yield* robot.moveTo(cup.x, cup.y, cupTopZ + 0.03);
    yield* robot.moveTo(cup.x, cup.y, cupTopZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    yield* robot.moveTo(cup.x, cup.y, cupTopZ + 0.15);
    yield* robot.moveTo(0.40, 0, 0.30);

    // --- THOROUGH FINAL VERIFICATION ---
    // Poll multiple times to let physics settle before declaring victory
    let finalBlock = null;
    let finalCup = null;

    for (let i = 0; i < 5; i++) {
        finalBlock = robot.see("blue_block");
        finalCup = robot.see("red_cup");
        // small delay implicit in movement or loop checks if needed, but here we just re-sample
    }

    if (finalBlock && finalCup) {
        let xyError = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        let heightDiff = finalBlock.z - finalCup.z;

        robot.log(`Final Verification: xyError=${xyError.toFixed(3)}, heightDiff=${heightDiff.toFixed(3)}`);

        // Strict success criteria: block is centered over cup and resting on top of it (~0.10 to ~0.15 height diff)
        if (xyError < 0.06 && heightDiff > 0.09 && heightDiff < 0.17) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: block is not properly stacked on the cup.");
}
