function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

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

    robot.log(`Found block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Found cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Found vase at (${vase.x.directives || vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // Safety check against vase collision:
    // Glass vase is 14 cm tall (z ~ 0.14) and fragile. 
    // If the vase is close to either the block or the cup, we need a high clearance path.
    let safeTransitZ = 0.32; // Generous height to clear the 14cm vase safely

    // 2. Approach and pick up the blue block
    let hoverZ = 0.20;
    let graspZ = 0.025; // Block is 4.4cm cube (z ~ 0.022 center)

    robot.log("Moving high above blue block...");
    let currentTip = robot.tip();
    yield* robot.moveTo(currentTip.x, currentTip.y, safeTransitZ);
    yield* robot.moveTo(block.x, block.y, safeTransitZ);

    robot.log("Descending to grasp blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block to safe transit height...");
    yield* robot.moveTo(block.x, block.y, safeTransitZ);

    // 3. Re-scan cup and vase to get latest positions (in case of slight discrepancies)
    cup = robot.see("red_cup") || cup;
    vase = robot.see("glass_vase");

    // If the vase is between the start and destination, plan a waypoint around it if necessary.
    // The arm moves in a straight line between points. To avoid knocking over the vase if it lies
    // directly between block and cup, we can detour via a neutral outer radius if needed, 
    // but moving at z = 0.32 clears the 14cm vase entirely (fingertips are well above it).
    robot.log("Moving safely above red cup at high altitude...");
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    robot.log("Descending to stack block on red cup...");
    // Red cup is 10 cm tall (top is at z ≈ 0.10). 
    // Blue block is 4.4 cm cube (half-height = 0.022).
    // Target z for stacking = cup_top + block_half_height = 0.10 + 0.022 = 0.122.
    // We add a tiny margin (0.005) so it doesn't slam into the cup rim.
    let stackZ = 0.13;
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    robot.log("Opening gripper to release block onto cup...");
    yield* robot.open();

    robot.log("Retracting straight up to safe height...");
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    robot.log("task complete");
    robot.done();
}
