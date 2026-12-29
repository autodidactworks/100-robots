function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // 1. Locate objects
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    robot.log(`Block found at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Cup found at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase found at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // 2. Approach and grasp the blue block
    // The block is a 4.4cm cube. Center is at block.z, so top is block.z + 0.022.
    // Approach from above to avoid side collisions.
    let approachZ = 0.20; // Safe clearance height

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    robot.log("Descending to blue block...");
    // Block center z is roughly 0.022. Grip around z = 0.025
    yield* robot.moveTo(block.x, block.y, 0.025);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // 3. Move to red cup avoiding the glass vase
    // Cup is 10cm tall (z goes from 0 to 0.10). We want to place the block on top.
    // Target drop height: cup top is ~0.10, block is 0.044, plus a little clearance.
    let targetZ = 0.16; 
    let targetX = cup.x;
    let targetY = cup.y;

    // If vase is present and too close to the direct path, we might need a safe waypoint.
    // The arm moves in straight lines. Let's check if the vase is between start and goal.
    if (vase) {
        // Simple collision avoidance: if vase is roughly between cup and block in Y, arc around it.
        // Let's use a safe intermediate waypoint higher up to clear the vase (14cm tall).
        let safeTransitZ = 0.25;
        robot.log("Moving via high waypoint to avoid vase...");
        let midX = (block.x + targetX) / 2;
        let midY = (block.y + targetY) / 2;
        
        // If vase is close to midY, push midY away from vase.y
        if (Math.abs(vase.y - midY) < 0.10) {
            midY += (vase.y > 0) ? -0.15 : 0.15;
        }

        yield* robot.moveTo(midX, midY, safeTransitZ);
    }

    robot.log("Moving above red cup...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    robot.log("Lowering block onto red cup...");
    yield* robot.moveTo(targetX, targetY, targetZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(targetX, targetY, approachZ);

    robot.log("task complete");
    robot.done();
}
