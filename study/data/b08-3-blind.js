function* program(robot) {
    robot.log("Starting robust stacking task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // 1. Initial object detection
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    robot.log(`Found block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Found cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Found vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // Constants for safety and dimensions
    // Vase is 14 cm tall -> z ~ 0.14. Safe transit height must be well above this (e.g. 0.35m).
    let safeTransitZ = 0.35; 
    let hoverZ = 0.20;
    
    // Block is a 4.4 cm cube (center is ~0.022 from table, but grasping slightly lower/center is best).
    let graspZ = 0.022; 

    // 2. Safe approach to block
    // Always move up/transit at high altitude to avoid knocking over the vase or cup along the way.
    let currentTip = robot.tip();
    robot.log("Moving to safe transit height...");
    yield* robot.moveTo(currentTip.x, currentTip.y, safeTransitZ);

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, safeTransitZ);

    robot.log("Descending to grasp blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    // Optional short pause/check can be simulated by moving up slightly and ensuring grip, 
    // but straight lift is standard.
    robot.log("Lifting blue block to safe transit height...");
    yield* robot.moveTo(block.x, block.y, safeTransitZ);

    // 3. Re-scan positions to account for any perceptual variance or dynamic updates
    block = robot.see("blue_block") || block;
    cup = robot.see("red_cup") || cup;
    vase = robot.see("glass_vase");

    // Check if the straight-line path from current position to the cup passes dangerously close 
    // to the glass vase (if vase exists). 
    // The arm moves in a straight line between fingertips (x1,y1,z1) and (x2,y2,z2).
    // At z = safeTransitZ (0.35m), the arm is well above the 0.14m vase, so direct movement at 
    # high z clears the vase entirely. However, let's verify horizontal proximity just in case.
    if (vase) {
        // Simple clearance check: if vase is between block and cup horizontally, 
        // high transit Z already protects it, but we can ensure we stay high.
        robot.log(`Vase located at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}). Maintaining high transit Z.`);
    }

    robot.log("Moving safely above red cup at high altitude...");
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // 4. Descend and stack
    // Red cup is 10 cm tall (top is at z ≈ 0.10). 
    // Blue block is 4.4 cm cube (half-height = 0.022).
    // Target z for stacking = cup_top + block_half_height = 0.10 + 0.022 = 0.122.
    // Let's descend carefully to hover just above the cup first, then place.
    let preStackZ = 0.18;
    let stackZ = 0.125; // 10cm cup + 2.2cm block center offset

    robot.log("Descending near red cup...");
    yield* robot.moveTo(cup.x, cup.y, preStackZ);
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    robot.log("Opening gripper to release block onto cup...");
    yield* robot.open();

    robot.log("Retracting straight up to safe height...");
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    robot.log("task complete");
    robot.done();
}
