function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts fully open
    yield* robot.open();

    // Re-check object positions dynamically to ensure maximum accuracy
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // Constants based on object dimensions
    // Table = 0, Block = 4.4cm cube, Cup = 10cm tall, Vase = 14cm tall
    const CLEARANCE_Z = 0.26; // Safely above the 14cm vase and 10cm cup
    const GRASP_Z = 0.022;    // Center of the 4.4cm cube
    const PLACE_Z = 0.145;    // Cup top (0.10) + half block (0.022) + safety margin

    // 1. Safe Approach & Grasp of the Blue Block
    // Move to a safe hover position directly above the block first
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
    // Straight vertical descent to prevent horizontal collision
    yield* robot.moveTo(block.x, block.y, GRASP_Z);
    
    yield* robot.close();
    
    // Straight vertical lift to clearance height
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

    // 2. Intelligent Obstacle Avoidance for the Glass Vase
    // Since robot.moveTo uses straight lines, we must prevent the arm (or carried block) 
    // from colliding with the tall glass vase if it lies between the start and goal.
    let targetX = cup.x;
    let targetY = cup.y;

    let midX = (block.x + targetX) / 2;
    let midY = (block.y + targetY) / 2;

    if (vase) {
        // Calculate distance from vase to the straight-line midpoint
        let distToVase = Math.hypot(vase.x - midX, vase.y - midY);
        // If the vase is close to our path, route significantly around it
        if (distToVase < 0.18) {
            robot.log("Vase is near direct path; routing wide to avoid collision.");
            // Push waypoint away from the vase in Y (or X depending on layout)
            let avoidSign = (vase.y >= 0) ? -1 : 1;
            midY += avoidSign * 0.22;
        }
    }

    // Move via safe intermediate waypoint at high altitude
    yield* robot.moveTo(midX, midY, CLEARANCE_Z);

    // 3. Approach Cup & Place Block
    // Move above the cup first
    yield* robot.moveTo(targetX, targetY, CLEARANCE_Z);
    // Lower carefully to release height
    yield* robot.moveTo(targetX, targetY, PLACE_Z);

    yield* robot.open();

    // 4. Safe Retraction
    yield* robot.moveTo(targetX, targetY, CLEARANCE_Z);

    robot.log("task complete");
    robot.done();
}
