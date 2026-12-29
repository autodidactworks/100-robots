function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup while avoiding glass vase.");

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

    robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // 2. Define safety and clearance parameters
    // Table is z = 0. Safe height avoids knocking over objects (vase is 14cm tall).
    let safeZ = 0.22; 
    let tip = robot.tip();

    // 3. Collision Avoidance Check & Waypoint Generation
    // If the vase is present, we must ensure the straight-line path from block to cup 
    // does not intersect the vase. Since `moveTo` uses straight lines, we force an 
    // intermediate high waypoint if the direct path passes too close to the vase.
    let viaX = null;
    let viaY = null;

    if (vase) {
        // Simple bounding box / distance check in the XY plane
        // Vase radius ~ 2.6cm (diameter 5.2), let's keep a clear margin of 10cm (0.10m)
        let clearRadius = 0.12;
        
        // Compute closest point of vase to the line segment (block -> cup)
        // For simplicity and extreme safety, if the vase is anywhere between block and cup X/Y,
        // or close to the direct path, we route via an outward waypoint (e.g., towards positive Y or negative Y).
        let midX = (block.x + cup.x) / 2;
        let midY = (block.y + cup.y) / 2;
        
        let dx = cup.x - block.x;
        let dy = cup.y - block.y;
        let lineLength = Math.sqrt(dx * dx + dy * dy);
        
        // Distance from vase to the direct line segment
        // Vector from block to vase
        let bvx = vase.x - block.x;
        let bvy = vase.y - block.y;
        
        // Projection factor along the line
        let t = lineLength > 0 ? (bvx * dx + bvy * dy) / (lineLength * lineLength) : 0;
        t = Math.max(0, Math.min(1, t));
        
        // Closest point on segment
        let cx = block.x + t * dx;
        let cy = block.y + t * dy;
        
        let distToVase = Math.sqrt((vase.x - cx) * (vase.x - cx) + (vase.y - cy) * (vase.y - cy));
        
        if (distToVase < clearRadius) {
            robot.log("Vase is near the direct path! Detouring via safe waypoint.");
            // Detour perpendicular to the path
            let perpX = -dy / (lineLength || 1);
            let perpY = dx / (lineLength || 1);
            
            // Choose the side opposite to the vase
            let side = (bvx * perpX + bvy * perpY) > 0 ? -1 : 1;
            viaX = midX + perpX * 0.15 * side;
            viaY = midY + perpY * 0.15 * side;
        }
    }

    // 4. Execution
    // Move up to safe height first if too low
    if (tip.z < safeZ) {
        yield* robot.moveTo(tip.x, tip.y, safeZ);
    }

    // Move above block
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Approach and grasp block (4.4cm cube, center z ~ 0.022. Grasp slightly above bottom/center: z = 0.028)
    let graspZ = 0.028;
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Lift block to safe height
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Detour if needed to avoid vase
    if (viaX !== null && viaY !== null) {
        robot.log("Moving through safe intermediate waypoint...");
        yield* robot.moveTo(viaX, viaY, safeZ);
    }

    // Re-check cup position dynamically in case of slight discrepancies
    cup = robot.see("red_cup") || cup;

    // Move above red cup
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    // Red cup is 10 cm tall (rim at z ~ 0.10). 
    // Stack block on top: cup top + half block height = 0.10 + 0.022 = 0.122.
    // Place slightly higher (0.135) to ensure a clean release without knocking the cup over.
    let placeZ = 0.135;
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    // Retract safely straight up
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    robot.log("task complete");
    robot.done();
}
