function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // 1. Ensure gripper starts fully open
    yield* robot.open();

    // 2. Poll perception to get stable, non-null readings for all objects
    let block = null;
    let cup = null;
    let vase = null;
    
    for (let i = 0; i < 15; i++) {
        block = robot.see("blue_block");
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");
        if (block && cup) break;
        // Small stabilizing move to give the physics/sensor loop time
        yield* robot.moveTo(0.40, 0, 0.25);
    }

    if (!block || !cup) {
        robot.log("Error: Critical objects (blue_block or red_cup) not perceived.");
        return;
    }

    robot.log(`Perceived block at (${block.x.toFixed(3)}, ${block.y.toFixed(3)}, ${block.z.toFixed(3)})`);
    robot.log(`Perceived cup at (${cup.x.toFixed(3)}, ${cup.y.toFixed(3)}, ${cup.z.toFixed(3)})`);
    if (vase) {
        robot.log(`Perceived vase at (${vase.x.toFixed(3)}, ${vase.y.toFixed(3)}, ${vase.z.toFixed(3)})`);
    }

    // 3. Dynamic Obstacle Clearance (Vase Avoidance)
    // The vase is 14 cm tall and 5.2 cm wide. We must ensure our travel arc clears it completely.
    let safeZ = 0.38; // High baseline clearance
    if (vase) {
        // Check if the vase is dangerously close to the direct line between block and cup
        // Using a point-to-line distance formula (2D projection on table)
        const x1 = block.x, y1 = block.y;
        const x2 = cup.x, y2 = cup.y;
        const vx = vase.x, vy = vase.y;
        
        const lineLenSq = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
        let t = 0;
        if (lineLenSq > 0.00001) {
            t = ((vx - x1) * (x2 - x1) + (vy - y1) * (y2 - y1)) / lineLenSq;
            t = Math.max(0, Math.min(1, t)); // clamp to segment
        }
        const projX = x1 + t * (x2 - x1);
        const projY = y1 + t * (y2 - y1);
        const distToPath = Math.hypot(vx - projX, vy - projY);

        robot.log(`Vase distance to travel path: ${distToPath.toFixed(3)}m`);
        
        // If vase is close to path, raise the transit height significantly to clear the 14cm vase safely
        if (distToPath < 0.20) {
            robot.log("Vase is near trajectory! Increasing clearance height.");
            safeZ = 0.45; 
        }
    }

    // 4. Approach and Grasp the Block
    const hoverZ = 0.18;
    // Block is a 4.4cm cube. Center is at z = 0.022. 
    // To grab around the middle, target fingertips near z = 0.022.
    const graspZ = 0.022;

    robot.log("Moving to hover above blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    robot.log("Descending to grasp height...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Verify grasp by lifting
    robot.log("Lifting block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // 5. Re-check positions to account for any slight shifts during pickup
    const freshBlock = robot.see("blue_block") || block;
    const freshCup = robot.see("red_cup") || cup;

    // 6. Safe Transit Route Construction
    // Instead of a single straight line that might clip the vase, we lift up, 
    // move via an elevated waypoint, and descend over the cup.
    const transitX = (freshBlock.x + freshCup.x) / 2;
    const transitY = (freshBlock.y + freshCup.y) / 2;

    robot.log("Lifting to safe transit altitude...");
    yield* robot.moveTo(freshBlock.x, freshBlock.y, safeZ);

    robot.log("Moving across via midpoint...");
    yield* robot.moveTo(transitX, transitY, safeZ);

    robot.log("Moving above target cup...");
    yield* robot.moveTo(freshCup.x, freshCup.y, safeZ);

    // 7. Precise Placement on the Red Cup
    // Cup is 10 cm tall (top surface is roughly at cup.z + 0.10).
    // Block is 4.4 cm tall, so its center when stacked will be at (cup_top_z + 0.022).
    const cupTopZ = freshCup.z + 0.10;
    const placeZ = cupTopZ + 0.022;

    robot.log("Approaching placement position...");
    yield* robot.moveTo(freshCup.x, freshCup.y, placeZ + 0.08);

    robot.log("Lowering onto cup...");
    yield* robot.moveTo(freshCup.x, freshCup.y, placeZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    // 8. Safe Retreat
    robot.log("Retracting arm safely...");
    yield* robot.moveTo(freshCup.x, freshCup.y, safeZ);
    yield* robot.moveTo(0.40, 0, 0.30);

    robot.log("task complete");
    robot.done();
}
