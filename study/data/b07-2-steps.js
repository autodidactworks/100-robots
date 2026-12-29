function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    const hoverZ = 0.20;
    const graspZ = 0.025; // Lower enough to firmly touch/contain the 4.4cm cube (z center ~0.022)
    const safeTransitZ = 0.25;

    // Helper function to check if the block is successfully held (z should be significantly above table)
    function isHoldingBlock() {
        const tip = robot.tip();
        const block = robot.see("blue_block");
        // If we are holding the block, the block's z position should be well above the table (> 0.08)
        // and close to the tip z.
        if (block && block.z > 0.08) {
            return true;
        }
        return false;
    }

    // Attempt grasping with retries if slip occurs
    let grasped = false;
    let attempts = 0;

    while (!grasped && attempts < 3) {
        attempts++;
        robot.log(`Grasp attempt ${attempts}`);

        yield* robot.open();

        // Re-read block position dynamically in case it shifted
        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Error: blue_block not found.");
            return;
        }

        // Approach and grasp
        yield* robot.moveTo(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        
        // Lift up
        yield* robot.moveTo(block.x, block.y, hoverZ);

        // Verify grip
        if (isHoldingBlock()) {
            grasped = true;
            robot.log("Block successfully grasped.");
        } else {
            robot.log("Grip failed / block slipped. Retrying...");
            yield* robot.open();
            // Move away slightly to reset
            yield* robot.moveTo(block.x + 0.05, block.y, hoverZ);
        }
    }

    if (!grasped) {
        robot.log("Failed to grasp block after multiple attempts.");
        return;
    }

    // Safely move to a high transit position
    yield* robot.moveTo(0.4, 0.0, safeTransitZ);

    // Dynamic cup tracking: cup might move or be at a new location, re-read continuously
    let cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: -0.15 }; // fallback position if temporarily obscured
    }

    robot.log(`Target cup located at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

    // Move high above the current cup position
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Red cup is 10cm tall (top at z=0.10). Block is 4.4cm cube.
    // Stack height: cup top (0.10) + half block height (0.022) = 0.122 + safety margin = 0.135
    const stackZ = 0.135;

    // Lower onto the cup
    yield* robot.moveTo(cup.x, cup.y, stackZ);
    
    // Release block onto cup
    yield* robot.open();

    // Retreat upward safely without knocking vase or cup
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Final verification: check if task is actually complete by checking block position relative to cup
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        const dx = finalBlock.x - finalCup.x;
        const dy = finalBlock.y - finalCup.y;
        const distXY = Math.sqrt(dx * dx + dy * dy);
        const heightZ = finalBlock.z;

        robot.log(`Final check - distXY: ${distXY.toFixed(3)}, heightZ: ${heightZ.toFixed(3)}`);

        // If block is roughly centered above the cup and elevated (> 0.09m), task is successful
        if (distXY < 0.06 && heightZ > 0.09) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: block is not stacked on the cup.");
}
