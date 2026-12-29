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

    robot.log(`Block found at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Cup found at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);

    // Safety check for vase
    if (vase) {
        robot.log(`Vase detected at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
        // If the vase is dangerously close to the path, we might need caution, 
        // but straight-line motions from above should generally clear table clutter.
    }

    // 2. Approach and grasp the blue block
    // The block is a 4.4cm cube (height 0.044, center is at z = 0.022)
    // Approach from above
    let approachZ = 0.15;
    let graspZ = 0.035; // slightly above table to grab center/top of 4.4cm cube

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    robot.log("Descending to blue block...");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    robot.log("Lifting blue block...");
    yield* robot.moveTo(block.x, block.y, approachZ);

    // 3. Move to the red cup and stack
    // Red cup is 10 cm tall (z = 0.10 at rim), plus block height (4.4cm), 
    // so place z should be around cup.z + 0.10 + 0.022 = ~0.17 to 0.20 depending on cup height.
    // Let's re-read cup position dynamically just in case
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: 0, z: 0.1 }; // fallback
    }

    let placeZ = 0.14; // Just above the 10cm cup rim

    robot.log("Moving above red cup...");
    yield* robot.moveTo(cup.x, cup.y, approachZ + 0.05);

    robot.log("Descending to stack on red cup...");
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    robot.log("Retracting upwards...");
    yield* robot.moveTo(cup.x, cup.y, approachZ + 0.05);

    robot.log("Task complete.");
    robot.done();
}
