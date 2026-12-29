function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // 1. Ensure gripper starts open
    yield* robot.open();

    // 2. Initial object sensing
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    // Define safe operational heights (in metres)
    const safeZ = 0.22;       // Safe travel height above all objects (tallest is vase at 0.14m)
    const graspZ = 0.024;     // Height to grasp 4.4cm cube (center is 0.022, bottom is 0)
    const cupHeight = 0.10;   // Red cup is 10 cm tall
    const blockHeight = 0.044;// Blue block is 4.4 cm
    // Stack target: cup top (0.10) + half block height (0.022) + small release clearance (0.015)
    const stackZ = cupHeight + (blockHeight / 2) + 0.015; 

    // 3. Advanced Obstacle Avoidance & Path Planning
    // The glass vase is 14 cm tall and 5.2 cm wide. A collision will knock it over.
    let waypoints = [];

    if (vase) {
        robot.log(`Glass vase detected at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}). Calculating collision-free path.`);
        
        // Define a bounding box/corridor between start/block and cup
        let minX = Math.min(block.x, cup.x) - 0.05;
        let maxX = Math.max(block.x, cup.x) + 0.05;
        let minY = Math.min(block.y, cup.y) - 0.05;
        let maxY = Math.max(block.y, cup.y) + 0.05;

        // Check if the vase is dangerously close to the direct path
        if (vase.x >= minX && vase.x <= maxX && vase.y >= minY && vase.y <= maxY) {
            robot.log("Vase is in the direct path! Generating detour waypoint.");
            
            // Determine safest side to route around the vase based on its Y position relative to center (Y=0)
            // If vase is in positive Y, route via negative Y, and vice versa.
            let detourY = (vase.y > 0) ? Math.min(block.y, cup.y) - 0.18 : Math.max(block.y, cup.y) + 0.18;
            let midX = (block.x + cup.x) / 2;
            
            waypoints.push({ x: midX, y: detourY });
        }
    }

    // 4. Execution Sequence
    
    // Move safely to hover above the block
    robot.log("Moving above blue block.");
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Lower straight down to grasp the block
    robot.log("Lowering to blue block.");
    yield* robot.moveTo(block.x, block.y, graspZ);

    // Grip the block securely
    robot.log("Closing gripper.");
    yield* robot.close();

    // Lift straight up to safe clearance height
    robot.log("Lifting blue block to safe height.");
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Re-read cup position just in case of any environment shifts
    cup = robot.see("red_cup") || cup;

    // Traverse any required detour waypoints safely at `safeZ`
    for (let wp of waypoints) {
        robot.log(`Navigating via safety waypoint (${wp.x.toFixed(2)}, ${wp.y.toFixed(2)}).`);
        yield* robot.moveTo(wp.x, wp.y, safeZ);
    }

    // Move to hover directly above the red cup
    robot.log("Moving above red cup.");
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    // Lower the block onto the cup
    robot.log("Lowering block onto red cup.");
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    // Release the block
    robot.log("Opening gripper.");
    yield* robot.open();

    // CRITICAL: Retreat vertically FIRST before any horizontal motion to prevent snagging or knocking over the stack
    robot.log("Retracting vertically from stack.");
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    robot.log("task complete");
    robot.done();
}
