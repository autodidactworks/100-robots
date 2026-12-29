function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Give vision a few frames to get accurate readings
    let block = null;
    let cup = null;
    let vase = null;
    
    for (let i = 0; i < 10; i++) {
        block = robot.see("blue_block");
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");
        // Small movement to prompt perception update if needed, or just wait by yielding a small move
        yield* robot.moveTo(0.40, 0, 0.25);
    }

    if (!block || !cup) {
        robot.log("Error: Could not perceive blue_block or red_cup.");
        return;
    }

    robot.log(`Found block at (${block.x.toFixed(3)}, ${block.y.toFixed(3)}, ${block.z.toFixed(3)})`);
    robot.log(`Found cup at (${cup.x.toFixed(3)}, ${cup.y.toFixed(3)}, ${cup.z.toFixed(3)})`);
    if (vase) {
        robot.log(`Found vase at (${vase.x.toFixed(3)}, ${vase.y.toFixed(3)}, ${vase.z.toFixed(3)})`);
    }

    // --- COLLISION AVOIDANCE CHECK WITH VASE ---
    // If the vase is close to the path between block and cup, use an elevated safe arc.
    let safeZ = 0.35; // default high clearance to avoid vase
    if (vase) {
        // Check if vase is roughly between block and cup (simple bounding box / midpoint check)
        const midX = (block.x + cup.x) / 2;
        const midY = (block.y + cup.y) / 2;
        const distToMid = Math.hypot(vase.x - midX, vase.y - midY);
        if (distToMid < 0.15) {
            robot.log("Vase is near the direct path! Using higher clearance arc.");
            safeZ = 0.42; // Go even higher over the vase
        }
    }

    // --- PHASE 1: PICK UP THE BLOCK ---
    const hoverZ = 0.18;
    const graspZ = 0.022; // Block is 4.4cm cube, center is at 0.022

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    robot.log("Descending to grasp blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Verify grasp by lifting slightly
    robot.log("Lifting block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // Re-check positions dynamically in case objects shifted or perception updated
    const freshBlock = robot.see("blue_block") || block;
    const freshCup = robot.see("red_cup") || cup;

    // --- PHASE 2: TRANSPORT VIA SAFE WAYPOINT ---
    // Compute intermediate waypoint to prevent knocking over the vase or dragging across the table
    const transitX = (freshBlock.x + freshCup.x) / 2;
    const transitY = (freshBlock.y + freshCup.y) / 2;

    robot.log("Moving to intermediate safe height...");
    yield* robot.moveTo(freshBlock.x, freshBlock.y, safeZ);

    robot.log("Moving across via transit point...");
    yield* robot.moveTo(transitX, transitY, safeZ);

    robot.log("Approaching above red cup...");
    // Cup is 10 cm tall (z ≈ 0.10). Block is 4.4 cm. Target place center Z = cup_top + block_half = 0.10 + 0.022 = 0.122
    const cupTopZ = freshCup.z + 0.10; 
    const placeZ = cupTopZ + 0.022 + 0.01; // slight safety margin above cup top before release

    yield* robot.moveTo(freshCup.x, freshCup.y, safeZ);
    yield* robot.moveTo(freshCup.x, freshCup.y, placeZ + 0.10);

    // --- PHASE 3: PLACE ON CUP ---
    robot.log("Lowering block onto cup...");
    yield* robot.moveTo(freshCup.x, freshCup.y, placeZ);

    robot.log("Opening gripper...");
    yield* robot.open();

    // --- PHASE 4: RETREAT SAFELY ---
    robot.log("Retracting arm safely...");
    yield* robot.moveTo(freshCup.x, freshCup.y, safeZ);
    yield* robot.moveTo(0.40, 0, 0.30);

    robot.log("task complete");
    robot.done();
}
