function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Scan objects to get their current positions
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    // Safety check for vase
    if (vase) {
        robot.log(`Glass vase located at ({vase.x}, {vase.y}). Planning path to avoid it.`);
    }

    // 1. Move above the blue block (hover position)
    // Block is a 4.4cm cube. Center is at z = 0.022. Grasp from above.
    let hoverZ = 0.15;
    let graspZ = 0.035; // slightly above table, adjusted for 4.4cm cube grasp

    robot.log("Moving above blue block.");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // 2. Lower to grab the blue block
    robot.log("Lowering to blue block.");
    yield* robot.moveTo(block.x, block.y, graspZ);

    // 3. Close gripper to grab block
    robot.log("Closing gripper.");
    yield* robot.close();

    // 4. Lift the block up safely
    robot.log("Lifting blue block.");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // Re-check cup position in case it shifted (though static, good practice)
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: 0 }; // Fallback
    }

    // Cup is 10 cm tall (z = 0.10) plus block height (4.4 cm) = stack top around z = 0.14+
    let stackZ = 0.16;

    robot.log("Moving above red cup.");
    // Move via an intermediate waypoint if vase is close to the direct line
    if (vase) {
        // Simple obstacle avoidance: if vase is between start and cup, detour around Y
        let midY = (block.y + cup.y) / 2;
        if (Math.abs(vase.y - midY) < 0.1) {
            let detourY = vase.y > 0 ? vase.y - 0.20 : vase.y + 0.20;
            yield* robot.moveTo(block.x, detourY, hoverZ);
            yield* robot.moveTo(cup.x, detourY, hoverZ);
        }
    }

    // Move directly above the cup
    yield* robot.moveTo(cup.x, cup.y, hoverZ);

    // 5. Lower onto the cup
    robot.log("Lowering block onto red cup.");
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    // 6. Release the block
    robot.log("Opening gripper.");
    yield* robot.open();

    // 7. Retreat safely
    robot.log("Retreating arm.");
    yield* robot.moveTo(cup.x, cup.y, hoverZ);

    robot.log("task complete");
    robot.done();
}
