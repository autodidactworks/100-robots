function* program(robot) {
    robot.log("Starting robust stacking task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    const hoverZ = 0.20;
    const graspZ = 0.025; // 4.4cm cube center is ~0.022
    const transitZ = 0.28; // Safe height above everything (vase is 14cm tall, cup is 10cm)

    // Helper function to safely move in straight lines avoiding obstacles
    function* safeMove(targetX, targetY, targetZ) {
        let current = robot.tip();
        // Go up first if we are too low
        if (current.z < transitZ) {
            yield* robot.moveTo(current.x, current.y, transitZ);
        }
        // Move horizontally at transit height
        yield* robot.moveTo(targetX, targetY, transitZ);
        // Descend to target Z
        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    // Loop until successfully stacked and verified
    for (let attempt = 0; attempt < 5; attempt++) {
        robot.log(`Attempt ${attempt + 1} to pick and stack.`);

        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        
        if (!block || !cup) {
            robot.log("Error: Could not find blue block or red cup.");
            yield* robot.open();
            continue;
        }

        // 1. Pick up the blue block
        yield* safeMove(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify if we actually caught the block (check if tip has something or block is lifted)
        // Since we can't directly check grasp pressure, we re-read the block position. 
        // If the block is high up (z > 0.05), we successfully lifted it!
        let checkBlock = robot.see("blue_block");
        if (!checkBlock || checkBlock.z < 0.05) {
            robot.log("Block slipped or missed! Retrying grasp...");
            yield* robot.open();
            continue;
        }

        // 2. Re-locate the cup in case it moved
        cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Lost track of red cup!");
            yield* robot.open();
            break;
        }

        // Cup height is 10 cm (z ~ 0.10). Block is 4.4 cm.
        // Target drop height: cup top (0.10) + block half-height (0.022) + small safety margin = ~0.13
        let dropZ = 0.135;

        robot.log("Moving above red cup to stack...");
        yield* safeMove(cup.x, cup.y, transitZ);

        // Re-check cup position right before descending in case it was nudged/moved
        cup = robot.see("red_cup") || cup;

        // Descend carefully onto the cup
        yield* robot.moveTo(cup.x, cup.y, transitZ); // align precisely
        yield* robot.moveTo(cup.x, cup.y, dropZ);

        // Open gripper to release block onto cup
        yield* robot.open();

        // Retract safely
        yield* robot.moveTo(cup.x, cup.y, transitZ);

        // 3. Verification step: Check if block is successfully stacked on the cup
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");

        if (finalBlock && finalCup) {
            let dx = Math.abs(finalBlock.x - finalCup.x);
            let dy = Math.abs(finalBlock.y - finalCup.y);
            // Cup radius is ~3.1 cm (6.2cm wide). Block is 4.4 cm wide.
            // If block is close to cup center (e.g. within 3.5 cm horizontally) and elevated (> 0.08m), success!
            if (dx < 0.035 && dy < 0.035 && finalBlock.z > 0.08 && finalCup.z > 0.04) {
                robot.log("Verification passed: Block is stacked on the cup!");
                robot.log("task complete");
                robot.done();
                return;
            } else {
                robot.log(`Verification failed. dx=${dx.toFixed(3)}, dy=${dy.toFixed(3)}, blockZ=${finalBlock.z.toFixed(3)}. Retrying...`);
            }
        } else {
            robot.log("Verification failed: Could not see objects clearly. Retrying...");
        }
    }

    robot.log("Max attempts reached or task could not be verified safely.");
}
