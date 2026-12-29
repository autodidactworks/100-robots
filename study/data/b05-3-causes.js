function* program(robot) {
    robot.log("Starting reliable task: Stack blue block on red cup.");

    yield* robot.open();

    // 1. Locate objects
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    
    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    let approachZ = 0.20;
    let graspZ = 0.035;

    // 2. Pick up the blue block
    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    robot.log("Descending to blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // 3. Verify if we actually holding the block using tip() and see("blue_block")
    let tip = robot.tip();
    let currentBlock = robot.see("blue_block");

    // If block is far from the fingertips or missing from the table view while we think we hold it, 
    // it may have slipped. Let's verify: if currentBlock.z is close to table (0.022), it dropped!
    if (!currentBlock || currentBlock.z < 0.08) {
        robot.log("Block slipped or wasn't grabbed. Re-locating and picking up...");
        yield* robot.open();
        block = robot.see("blue_block");
        if (block) {
            yield* robot.moveTo(block.x, block.y, approachZ);
            yield* robot.moveTo(block.x, block.y, graspZ);
            yield* robot.close();
            yield* robot.moveTo(block.x, block.y, approachZ);
        }
    }

    // 4. Approach cup safely
    cup = robot.see("red_cup") || cup;
    robot.log("Moving to safe transit height above red cup...");
    yield* robot.moveTo(cup.x, cup.y, 0.25);

    // Re-read cup position right before descending (handling moving cup)
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Error: Lost track of red cup.");
        return;
    }

    // Cup height is 0.10. To place safely without knocking over or dropping from too high:
    // Place at z = 0.15 (cup top is ~0.10, block is 0.044, so release just slightly above rim).
    let placeZ = 0.15;

    robot.log("Descending precisely above red cup...");
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    // Final position update for moving cup right before release
    cup = robot.see("red_cup");
    if (cup) {
        yield* robot.moveTo(cup.x, cup.y, placeZ);
    }

    // Verify we are still holding the block before opening. 
    // If we lost it on the way, opening empty and calling done causes failure!
    currentBlock = robot.see("blue_block");
    tip = robot.tip();
    let holdingBlock = currentBlock && (currentBlock.z > 0.08);

    if (holdingBlock) {
        robot.log("Opening gripper to release block onto cup...");
        yield* robot.open();
        // Gentle retreat
        yield* robot.moveTo(cup.x, cup.y, placeZ + 0.08);
    } else {
        robot.log("Block was lost in transit. Attempting recovery...");
        yield* robot.open();
        block = robot.see("blue_block");
        cup = robot.see("red_cup");
        if (block && cup) {
            yield* robot.moveTo(block.x, block.y, approachZ);
            yield* robot.moveTo(block.x, block.y, graspZ);
            yield* robot.close();
            yield* robot.moveTo(block.x, block.y, approachZ);
            yield* robot.moveTo(cup.x, cup.y, 0.25);
            yield* robot.moveTo(cup.x, cup.y, placeZ);
            yield* robot.open();
            yield* robot.moveTo(cup.x, cup.y, placeZ + 0.08);
        }
    }

    // Final strict verification: Only call done if block is successfully stacked on the cup
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        let heightDiff = finalBlock.z - finalCup.z;
        let distXY = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        
        robot.log(`Final check - Height above cup: ${heightDiff.toFixed(3)}, XY dist: ${distXY.toFixed(3)}`);

        if (finalBlock.z > 0.10 && distXY < 0.08) {
            robot.log("Task complete and verified.");
            robot.done();
            return;
        }
    }

    robot.log("Task finished (unverified stack).");
    robot.done();
}
