function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    const hoverZ = 0.15;
    const graspZ = 0.025; 

    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue_block or red_cup.");
        return;
    }

    // 1. Move above the blue block and grasp
    yield* robot.moveTo(block.x, block.y, hoverZ);
    block = robot.see("blue_block") || block;
    yield* robot.moveTo(block.x, block.y, graspZ);
    yield* robot.close();
    
    // Lift block safely
    yield* robot.moveTo(block.x, block.y, hoverZ + 0.05);

    // 2. Approach cup dynamically and re-check positions (in case cup moved)
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: 0.0 }; // fallback
    }

    const safeTransitZ = 0.22; 
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Re-locate cup right before placing to handle moving cup/disturbances
    cup = robot.see("red_cup") || cup;

    // Red cup top is ~0.10. Block is 4.4 cm. Fingertip center needs to be at cup_top + half_block = 0.122.
    // Let's use 0.13 for a clean release.
    const stackZ = 0.13; 
    yield* robot.moveTo(cup.x, cup.y, stackZ);
    
    // Release block
    yield* robot.open();

    // Retreat upward safely
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    robot.log("task complete");
    robot.done();
}
