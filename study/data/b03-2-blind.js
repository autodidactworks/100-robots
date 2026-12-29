function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // 1. Locate objects dynamically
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

    // Safety clearance heights (table is z=0, vase is 0.14m, cup is 0.10m)
    const CLEARANCE_Z = 0.25; 

    // 2. Safe Approach & Grasp of the Blue Block
    // Block is a 4.4 cm cube (z size 0.044, center is at ~0.022)
    let graspZ = 0.025;
    
    // Move high above block first to avoid knocking anything over
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
    // Descend straight down to the block
    yield* robot.moveTo(block.x, block.y, graspZ);
    
    yield* robot.close();
    
    // Lift straight up to clearance height
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

    // 3. Collision-Free Path Planning around the Glass Vase
    // Cup top is at z = 0.10. Block is 0.044 tall. Drop center should be around z = 0.10 + 0.022 + 0.01 = 0.132.
    let targetX = cup.x;
    let targetY = cup.y;
    let targetZ = 0.145; // slightly above cup top to safely release

    // Compute a safe intermediate waypoint to guarantee we don't knock over the vase (14cm tall, 5.2cm wide)
    let midX = (block.x + targetX) / 2;
    let midY = (block.y + targetY) / 2;

    if (vase) {
        // Check if vase is close to the direct line between block and cup
        let distToVase = Math.hypot(vase.x - midX, vase.y - midY);
        if (distToVase < 0.15) {
            robot.log("Vase is near path, routing wide around it.");
            // Shift waypoint away from the vase in Y (or X if needed)
            let sign = (vase.y >= 0) ? -1 : 1;
            midY += sign * 0.18;
        }
    }

    // Traverse via safe high altitude waypoint
    yield* robot.moveTo(midX, midY, CLEARANCE_Z);

    // 4. Approach Cup & Place Block
    yield* robot.moveTo(targetX, targetY, CLEARANCE_Z);
    yield* robot.moveTo(targetX, targetY, targetZ);

    yield* robot.open();

    // 5. Retract Safely
    yield* robot.moveTo(targetX, targetY, CLEARANCE_Z);

    robot.log("task complete");
    robot.done();
}
