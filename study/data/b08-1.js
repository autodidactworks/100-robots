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

    robot.log(`Found block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Found cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Found vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // 2. Approach and pick up the blue block
    // The block is a 4.4 cm cube, so center is around z = 0.022.
    // Approach from above to avoid collisions.
    let hoverZ = 0.15;
    let graspZ = 0.03; // slightly above table to grab the cube center/sides

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    robot.log("Descending to grasp blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // 3. Move to the red cup safely
    // The cup is 10 cm tall (z ~ 0.10). The block is 4.4 cm.
    // To stack on top of the cup, we need to go above: cup.z + cup_height + block_height/2 + clearance.
    // Cup height = 0.10, top of cup is roughly z = 0.10.
    // Let's re-read positions in case they shifted slightly, or use current cup pos.
    cup = robot.see("red_cup") || cup;
    
    let stackZ = 0.18; // Safe height above the cup to clear it before releasing

    robot.log("Moving above red cup...");
    // If vase is close to the path, moving high (z = 0.25) can help clear the vase (14 cm tall).
    let transitZ = 0.25; 
    if (vase && Math.abs(vase.y) < 0.15) {
        // If vase is somewhat central, ensure we arc high enough
        transitZ = 0.28;
    }

    // Move via a safe intermediate waypoint if necessary, or straight up-over-down
    let currentTip = robot.tip();
    yield* robot.moveTo(currentTip.x, currentTip.y, transitZ);
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    robot.log("Descending to stack block on red cup...");
    // Cup top is at roughly z = 0.10. Block half-height is 0.022. 
    // Target z should be cup_top + block_half_height = 0.10 + 0.022 = 0.122 (plus a tiny bit to settle).
    let targetZ = 0.125;
    yield* robot.moveTo(cup.x, cup.y, targetZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    robot.log("Retracting safely...");
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    robot.log("task complete");
    robot.done();
}
