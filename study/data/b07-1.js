function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Small helper to safely move with a small hover above target
    const hoverZ = 0.15;
    const graspZ = 0.05; // Adjust based on object heights (block is 4.4cm -> center ~0.022)

    // Locate objects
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
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}) - avoiding!`);
    }

    // 1. Move above the blue block
    yield* robot.moveTo(block.x, block.y, hoverZ);
    // Lower to grasp
    yield* robot.moveTo(block.x, block.y, graspZ);
    yield* robot.close();
    // Lift block
    yield* robot.moveTo(block.x, block.y, hoverZ + 0.05);

    // Re-locate cup in case of slight shifts, and calculate stack position
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: 0.0 }; // fallback
    }

    // Red cup is 10 cm tall (z = 0.10 top). Block is 4.4 cm. 
    // To stack on top, target Z should be cup top + half block height + margin = 0.10 + 0.022 + 0.01 = 0.132
    const stackZ = 0.14;
    const safeTransitZ = 0.22; // High enough to clear cup and vase

    // Move high above cup to avoid vase/cup collision
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Lower onto the cup
    yield* robot.moveTo(cup.x, cup.y, stackZ);
    
    // Release block
    yield* robot.open();

    // Retreat upward safely
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    robot.log("task complete");
    robot.done();
}
