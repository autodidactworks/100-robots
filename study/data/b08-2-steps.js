function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper function for pausing/waiting a tiny bit if needed, or just stepping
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

    // Verify we actually have the block by checking tip or seeing block position relative to tip,
    // but we can also just lift and check if block moved with us.
    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // Re-check block and cup positions dynamically to handle moving objects and slip!
    block = robot.see("blue_block");
    cup = robot.see("red_cup");
    let tip = robot.see("blue_block"); // If block is held, see("blue_block") gives its current position!

    // If block is not near the fingertips (meaning it slipped), re-grasp it!
    let currentTip = robot.tip();
    if (tip && Math.hypot(tip.x - currentTip.x, tip.y - currentTip.y) > 0.05) {
        robot.log("Block slipped! Re-grasping...");
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);
    }

    // 3. Navigate safely to above the cup (re-read cup position in case someone moved it)
    cup = robot.see("red_cup") || cup;
    if (!cup) {
        robot.log("Error: Lost track of red cup.");
        return;
    }

    robot.log("Moving high above red cup...");
    let transitZ = 0.28;
    yield* robot.moveTo(currentTip.x, currentTip.y, transitZ);
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // 4. Update cup position one last time right before placing, since someone might move it during transit
    cup = robot.see("red_cup") || cup;

    robot.log("Descending to stack block on red cup...");
    // Cup is 10cm tall (z ~ 0.10). Block is 4.4cm. 
    // To place it gently on top without knocking the cup over, descend directly above current cup x,y.
    let targetZ = 0.135; // slightly above cup top (0.10 + 0.022 = 0.122, + margin)
    yield* robot.moveTo(cup.x, cup.y, targetZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // 5. Verification step: Check if the block is actually stacked on the cup before calling done!
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        let heightDiff = finalBlock.z - finalCup.z;
        robot.log(`Verification: dist=${dist.toFixed(2)}, heightDiff=${heightDiff.toFixed(2)}`);
        
        // Cup is at z ~ 0.05 when upright, block should be around z ~ 0.10+ if stacked successfully
        if (dist < 0.07 && finalBlock.z > 0.08) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Task verification failed (block not stacked or cup knocked over). Not calling done.");
}
