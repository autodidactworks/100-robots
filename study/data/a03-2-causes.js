function* program(robot) {
    // Helper to move with clearance
    function* moveToSafe(x, y) {
        const CLEARANCE_Z = 0.20;
        yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE_Z);
        yield* robot.moveTo(x, y, CLEARANCE_Z);
    }

    // Helper to get fresh data
    function* getTarget(name) {
        // Poll a few times if needed or just return fresh see
        return robot.see(name);
    }

    try {
        // 1. Initial observation
        let block = robot.see('blue_block');
        let cup = robot.see('red_cup');

        // 2. Pick up the blue block
        yield* robot.open();
        yield* moveToSafe(block.x, block.y);
        // Move down to grasp (block is 4.4cm, center is 2.2cm)
        yield* robot.moveTo(block.x, block.y, 0.022);
        yield* robot.close();
        
        // Lift to verify
        yield* robot.moveTo(block.x, block.y, 0.20);
        
        // 3. Move block above the red cup
        // Re-check cup position in case it moved
        cup = robot.see('red_cup');
        yield* moveToSafe(cup.x, cup.y);
        
        // 4. Place on top (cup is 0.1m, block center 0.022m)
        // Set slightly higher to ensure release
        yield* robot.moveTo(cup.x, cup.y, 0.15);
        yield* robot.moveTo(cup.x, cup.y, 0.125);
        
        yield* robot.open();
        
        // 5. Retreat and finish
        yield* robot.moveTo(cup.x, cup.y, 0.20);
        
        robot.log("task complete");
        robot.done();
    } catch (e) {
        robot.log("Task failed: " + e.message);
    }
}
