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

    // --- SLIPPAGE CHECK ---
    // Check if we actually successfully grasped the block by seeing where it is relative to fingertips (tip)
    let tip = robot.tip();
    let currentBlock = robot.see("blue_block");
    
    if (!currentBlock) {
        robot.log("Block lost completely!");
        return;
    }

    let distToTip = Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y, currentBlock.z - tip.z);
    if (distToTip > 0.10) {
        robot.log("Block slipped during lift! Re-attempting grasp...");
        yield* robot.open();
        // Re-read block position
        currentBlock = robot.see("blue_block") || block;
        yield* robot.moveTo(currentBlock.x, currentBlock.y, currentBlock.z + hoverHeight);
        yield* robot.moveTo(currentBlock.x, currentBlock.y, graspHeight);
        yield* robot.close();
        yield* robot.moveTo(currentBlock.x, currentBlock.y, currentBlock.z + hoverHeight);
    }

    // --- DYNAMIC CUP TRACKING & PLACEMENT PHASE ---
    // Cup may move during the job. Repeatedly poll cup position and approach dynamically.
    robot.log("Moving to dynamic approach above cup...");
    
    for (let step = 0; step < 5; step++) {
        cup = robot.see("red_cup") || cup;
        currentBlock = robot.see("blue_block") || tip; // fallback
        
        let targetX = cup.x;
        let targetY = cup.y;
        let targetZ = 0.35 - (step * 0.05); // step down gradually while tracking cup
        
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Final precise cup location check
    cup = robot.see("red_cup") || cup;
    
    // Cup is 10 cm tall (z ~ 0.10) + block half height (0.022) = stack target
    const cupTopZ = cup.z + 0.10 + 0.022;

    robot.log("Lowering onto cup...");
    yield* robot.moveTo(cup.x, cup.y, cupTopZ + 0.04);
    yield* robot.moveTo(cup.x, cup.y, cupTopZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    yield* robot.moveTo(cup.x, cup.y, cupTopZ + 0.15);
    yield* robot.moveTo(0.40, 0, 0.30);

    // --- FINAL VERIFICATION ---
    // Verify block is now successfully stacked (close to cup's top xy and higher than cup)
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let xyError = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        let heightDiff = finalBlock.z - finalCup.z;

        robot.log(`Verification: xyError=${xyError.toFixed(3)}, heightDiff=${heightDiff.toFixed(3)}`);

        // Block should be close horizontally to cup center and stacked above cup top (~0.10m tall)
        if (xyError < 0.08 && heightDiff > 0.08 && heightDiff < 0.20) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: block is not properly stacked on the cup.");
}
