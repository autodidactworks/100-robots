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

    robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // 2. Safe transit / Waypoints to avoid knocking over the glass vase
    // Since moveTo takes a straight line, if the vase is between the start/block and the cup,
    // a direct movement could knock it over. We use a safe overhead clearance height (z = 0.25).
    let safeZ = 0.25;

    // Current tip position
    let tip = robot.tip();

    // Move high above current position first to avoid dragging across table clutter
    if (tip.z < safeZ) {
        yield* robot.moveTo(tip.x, tip.y, safeZ);
    }

    // Move high above the block
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Approach and grasp the blue block (4.4 cm cube, center z ~ 0.022)
    let graspZ = 0.03; 
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper on blue block...");
    yield* robot.close();

    // Lift straight up to safe height
    yield* robot.moveTo(block.x, block.y, safeZ);

    // Re-check cup position in case it moved or to get latest coordinates
    cup = robot.see("red_cup") || cup;

    // Move high above the red cup
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    // Red cup is 10 cm tall (top rim is around z = 0.10).
    // Place slightly above the rim to stack securely without tipping the cup.
    let placeZ = 0.13;
    yield* robot.moveTo(cup.x, cup.y, placeZ);

    robot.log("Opening gripper to release block...");
    yield* robot.open();

    // Retract straight up safely
    yield* robot.moveTo(cup.x, cup.y, safeZ);

    robot.log("task complete");
    robot.done();
}
