function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // 1. Initial perception
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    let hoverZ = 0.18;
    let graspZ = 0.03; // Block is 4.4cm cube (z from 0 to 0.044)

    // 2. Pick up the blue block
    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    robot.log("Descending to grasp blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // 3. Robust Slip Detection:
    // Check if the block is actually still in the fingers by seeing where blue_block is.
    // If see("blue_block") is far away from robot.tip(), it slipped or wasn't grabbed!
    let currentTip = robot.tip();
    let seenBlock = robot.see("blue_block");
    
    if (!seenBlock || Math.hypot(seenBlock.x - currentTip.x, seenBlock.y - currentTip.y) > 0.06) {
        robot.log("Block slipped or wasn't grabbed! Re-attempting grasp...");
        yield* robot.open();
        block = robot.see("blue_block") || block;
        yield* robot.moveTo(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);
    }

    // 4. Navigate safely to above the cup (re-read cup position in case someone moved it)
    cup = robot.see("red_cup") || cup;
    if (!cup) {
        robot.log("Error: Lost track of red cup.");
        return;
    }

    robot.log("Moving high above red cup...");
    let transitZ = 0.28;
    currentTip = robot.tip();
    yield* robot.moveTo(currentTip.x, currentTip.y, transitZ);
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // 5. Final approach with dynamic re-targeting (to handle someone moving the cup during transit)
    cup = robot.see("red_cup") || cup;
    if (!cup) {
        robot.log("Error: Lost track of red cup during approach.");
        return;
    }

    // To prevent knocking the cup over, approach from slightly above and descend very carefully,
    // or stop if the cup moves away / gets knocked.
    robot.log("Descending to stack block on red cup...");
    let targetZ = 0.135; 
    yield* robot.moveTo(cup.x, cup.y, targetZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // 6. Verification step: Check if the block is actually stacked on the cup before calling done!
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        let heightDiff = finalBlock.z - finalCup.z;
        robot.log(`Verification: dist=${dist.toFixed(2)}, heightDiff=${heightDiff.toFixed(2)}`);
        
        // Cup z for upright is 0.05. Knocked over cup has z ~ 0.031.
        // Stacked block should be close horizontally to cup and significantly higher than table (> 0.08).
        if (dist < 0.07 && finalBlock.z > 0.08 && finalCup.z > 0.04) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Task verification failed (block not stacked or cup knocked over). Not calling done.");
}
