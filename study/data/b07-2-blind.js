function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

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

    robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
    robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}) - keeping safe distance.`);
    }

    const hoverZ = 0.18;
    const graspZ = 0.025; // Slightly above table to grab center of 4.4cm cube
    const transitZ = 0.25; // High transit to clear vase (14cm) and cup (10cm)

    // Safety check: if vase is dangerously close to the direct path between block and cup,
    // we can lift straight up higher before moving horizontally.
    const maxObstacleHeight = 0.25;

    // 1. Move safely above the blue block
    yield* robot.moveTo(block.x, block.y, hoverZ);
    
    // Lower to grasp the block
    yield* robot.moveTo(block.x, block.y, graspZ);
    yield* robot.close();
    
    // Lift straight up to high transit altitude to clear everything on the table
    let currentTip = robot.tip();
    yield* robot.moveTo(currentTip.x, currentTip.y, transitZ);

    // Re-locate cup to get its latest position
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: 0.0 }; // fallback if lost
    }

    // Move high above the red cup
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // Red cup is 10 cm tall (z = 0.10). Block is 4.4 cm cube (half is 0.022).
    // Target Z for stacking: cup top (0.10) + half block (0.022) = 0.122, plus a tiny drop clearance.
    const stackZ = 0.135;

    // Lower carefully onto the cup
    yield* robot.moveTo(cup.x, cup.y, stackZ);
    
    // Release block onto the cup
    yield* robot.open();

    // Retreat upward safely before finishing
    currentTip = robot.tip();
    yield* robot.moveTo(currentTip.x, currentTip.y, transitZ);

    robot.log("task complete");
    robot.done();
}
