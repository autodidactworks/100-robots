function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup while avoiding glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Locate objects initially
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue_block or red_cup.");
        return;
    }

    robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // Heights & Clearances
    const graspZ = 0.025;      // Center of 4.4cm cube sitting on table
    const highTransitZ = 0.28; // Well above the 14cm vase and 10cm cup
    const hoverOffsetZ = 0.12; // Height above objects for approaching

    // ----------------------------------------------------
    // STEP 1: Pick up the blue block safely
    // ----------------------------------------------------
    // Approach from the side/above if vase is nearby, but a high vertical lift 
    // right after grasping avoids horizontal collision with table clutter.
    yield* robot.moveTo(block.x, block.y, block.z + hoverOffsetZ);
    yield* robot.moveTo(block.x, block.y, graspZ);
    yield* robot.close();
    
    // Immediately lift straight up to high transit altitude to clear vase and cup
    let tip = robot.tip();
    yield* robot.moveTo(tip.x, tip.y, highTransitZ);

    // ----------------------------------------------------
    // STEP 2: Plan collision-free path to the red cup
    // ----------------------------------------------------
    // Re-check cup position in case of sensor jitter
    cup = robot.see("red_cup") || cup;
    vase = robot.see("glass_vase"); // Re-check vase

    let targetX = cup.x;
    let targetY = cup.y;

    // Obstacle Avoidance:
    // If the vase exists and lies roughly between the current position and the cup,
    // detour around the vase to prevent knocking it over during horizontal transit.
    if (vase) {
        // Calculate vector from current tip to cup
        let dx = cup.x - tip.x;
        let dy = cup.y - tip.y;
        let distToCup = Math.hypot(dx, dy);

        // Vector from tip to vase
        let vdx = vase.x - tip.x;
        let vdy = vase.y - tip.y;
        let distToVase = Math.hypot(vdx, vdy);

        // If vase is close to the direct line (simple dot product / projection heuristic)
        // We push the intermediate waypoint away from the vase perpendicular to the path.
        if (distToVase < distToCup) {
            robot.log("Vase is near transit path. Applying waypoint detour.");
            // Determine a safe side to detour based on cross product / signs
            let sideSign = (vdx * dy - vdy * dx) > 0 ? 1 : -1;
            // Shift waypoint perpendicularly away from vase
            // Vase radius ~5.2cm, add safety margin -> 0.10m offset
            let perpX = -vdy / distToVase * sideSign * 0.15;
            let perpY = vdx / distToVase * sideSign * 0.15;
            
            let waypointX = vase.x + perpX;
            let waypointY = vase.y + perpY;

            yield* robot.moveTo(waypointX, waypointY, highTransitZ);
        }
    }

    // Move high above the red cup
    yield* robot.moveTo(targetX, targetY, highTransitZ);

    // ----------------------------------------------------
    // STEP 3: Stack on the cup
    // ----------------------------------------------------
    // Red cup is 10 cm tall (z = 0.10 top). Block is 4.4 cm cube (half is 0.022).
    // Target Z = cup top (0.10) + half block (0.022) = 0.122. Add a tiny bit so it rests securely.
    const stackZ = 0.132;

    yield* robot.moveTo(targetX, targetY, stackZ);
    yield* robot.open();

    // ----------------------------------------------------
    // STEP 4: Retreat safely
    // ----------------------------------------------------
    tip = robot.tip();
    yield* robot.moveTo(tip.x, tip.y, highTransitZ);

    robot.log("task complete");
    robot.done();
}
