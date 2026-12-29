function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Re-read positions dynamically
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    // Define safe heights
    const safeZ = 0.20; // Safe clearance height to avoid knocking over vase or objects
    const graspZ = 0.025; // Height to grasp the 4.4cm cube (center is 0.022, bottom is 0)
    
    // Cup is 10cm tall (z=0.10). Block is 4.4cm. Stack target center should be around cup_top + block_height/2 = 0.10 + 0.022 = 0.122
    // Add a little extra clearance to release safely without disturbing the cup.
    const stackZ = 0.135; 

    // --- OBSTACLE AVOIDANCE PLANNING ---
    // The glass vase is 14cm tall and fragile. We must not collide with it.
    // We will use an intermediate waypoint if the direct path passes too close to the vase.
    let targetWaypoints = [];
    
    // Default path: Lift -> Intermediate (if needed) -> Above Cup -> Lower -> Release -> Retreat
    let hoverX = block.x;
    let hoverY = block.y;

    // Check if vase exists and poses a collision risk between start/block and cup
    if (vase) {
        robot.log(`Glass vase located at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}). Checking clearance.`);
        
        // Simple bounding box / distance check: if vase is near the line connecting block and cup
        // We can force a safe routing via a neutral Y coordinate (e.g., away from the vase).
        let lineMinX = Math.min(block.x, cup.x);
        let lineMaxX = Math.max(block.x, cup.x);
        let lineMinY = Math.min(block.y, cup.y);
        let lineMaxY = Math.max(block.y, cup.y);

        if (vase.x >= lineMinX - 0.08 && vase.x <= lineMaxX + 0.08 &&
            vase.y >= lineMinY - 0.08 && vase.y <= lineMaxY + 0.08) {
            
            robot.log("Vase is near the direct path. Planning detour.");
            // Route around the vase by shifting Y outward
            let detourY = (vase.y > 0) ? vase.y - 0.25 : vase.y + 0.25;
            targetWaypoints.push({ x: (block.x + cup.x) / 2, y: detourY });
        }
    }

    // 1. Move safely above the blue block
    robot.log("Moving above blue block.");
    yield* robot.moveTo(block.x, block.y, safeZ);

    // 2. Lower precisely to grasp the blue block
    robot.log("Lowering to blue block.");
    yield* robot.moveTo(block.x, block.y, graspZ);

    // 3. Close gripper firmly
    robot.log("Closing gripper.");
    yield* robot.close();

    // 4. Lift straight up to safe height
    robot.log("Lifting blue block to safe height.");
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Re-read cup position in case of minor discrepancies, though static
    cup = robot.see("red_cup") || cup;

    // 5. Navigate via waypoints if detours were planned
    for (let wp of targetWaypoints) {
        robot.log(`Moving via waypoint (${wp.x.toFixed(2)}, ${wp.y.toFixed(2)}).`);
        yield* robot.moveTo(wp.x, wp.y, safeZ);
    }

    // 6. Move above the red cup
    robot.log("Moving above red cup.");
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    // 7. Lower carefully onto the red cup
    robot.log("Lowering block onto red cup.");
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    // 8. Release the block
    robot.log("Opening gripper.");
    yield* robot.open();

    // 9. Retract vertically before any horizontal movement to avoid knocking over the stack/cup
    robot.log("Retracting vertically.");
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    robot.log("task complete");
    robot.done();
}
