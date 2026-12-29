function* program(robot) {
    robot.log("Starting highly robust task: Stack blue block on red cup without hitting glass vase.");

    const hoverZ = 0.22;
    const graspZ = 0.022; // Block height is 4.4cm, so center is around 0.022
    const safeTransitZ = 0.25;

    // Helper: Check if block is securely held by checking if its z is elevated and close to the gripper tip
    function isHoldingBlock() {
        const block = robot.see("blue_block");
        const tip = robot.tip();
        if (!block) return false;
        // If block Z is high (> 0.08) and reasonably close to the tip Z
        return block.z > 0.08 && Math.abs(block.z - tip.z) < 0.10;
    }

    let grasped = false;
    let attempts = 0;

    while (!grasped && attempts < 3) {
        attempts++;
        robot.log(`Grasp attempt ${attempts}`);

        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Error: blue_block not found.");
            return;
        }

        // Approach from above
        yield* robot.moveTo(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        
        // Lift up carefully
        yield* robot.moveTo(block.x, block.y, hoverZ);

        if (isHoldingBlock()) {
            grasped = true;
            robot.log("Block successfully grasped.");
        } else {
            robot.log("Grip failed / slip detected. Retrying...");
            yield* robot.open();
            yield* robot.moveTo(block.x + 0.04, block.y, hoverZ);
        }
    }

    if (!grasped) {
        robot.log("Failed to grasp block after multiple attempts.");
        return;
    }

    // Move to an intermediate safe waypoint to avoid dragging/knocking objects or the vase
    yield* robot.moveTo(0.40, -0.25, safeTransitZ);

    // Continuously poll cup position because someone might move it during the job
    let cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.40, y: -0.15 }; // fallback
    }

    robot.log(`Target cup located at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);

    // Move high above the latest cup position
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Re-check cup position right before descending to ensure ultimate accuracy against moving cup
    let freshCup = robot.see("red_cup");
    if (freshCup) {
        cup = freshCup;
    }

    // Red cup is 10cm tall (top at z=0.10). Block is 4.4cm cube.
    // Stack height: cup top (0.10) + half block height (0.022) + small safety margin = 0.132
    const stackZ = 0.135;

    // Lower precisely onto the cup
    yield* robot.moveTo(cup.x, cup.y, stackZ);
    
    // Release block
    yield* robot.open();

    // Retreat upward safely without knocking the cup or vase
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Final verification check
    let finalBlock = robot.see("blue_block");
    let finalCup = robot.see("red_cup");

    if (finalBlock && finalCup) {
        const dx = finalBlock.x - finalCup.x;
        const dy = finalBlock.y - finalCup.y;
        const distXY = Math.sqrt(dx * dx + dy * dy);
        const heightZ = finalBlock.z;

        robot.log(`Final check - distXY: ${distXY.toFixed(3)}, heightZ: ${heightZ.toFixed(3)}`);

        // Successfully stacked if close to center horizontally and elevated on top of the cup (> 0.09m)
        if (distXY < 0.06 && heightZ > 0.09) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: block is not stacked on the cup.");
}
