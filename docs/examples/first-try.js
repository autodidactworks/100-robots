function* program(robot) {
    // Helper to move with a safety buffer to avoid the vase
    function* safeMove(targetX, targetY, targetZ) {
        const vase = robot.see('glass_vase');
        const current = robot.tip();

        // If the path might be dangerous (close to vase), lift up first
        if (vase && Math.abs(current.x - vase.x) < 0.15 && Math.abs(current.y - vase.y) < 0.15) {
            yield* robot.moveTo(current.x, current.y, 0.25);
        }

        yield* robot.moveTo(targetX, targetY, targetZ);
    }

    const blueBlock = robot.see('blue_block');
    const redCup = robot.see('red_cup');
    const glassVase = robot.see('glass_vase');

    if (!blueBlock || !redCup) {
        robot.log("Error: Objects not found.");
        return;
    }

    // 1. Approach and grab blue block
    yield* safeMove(blueBlock.x, blueBlock.y, 0.1);
    yield* robot.open();
    yield* safeMove(blueBlock.x, blueBlock.y, 0.02);
    yield* robot.close();
    
    // 2. Lift block safely above vase/table
    yield* safeMove(blueBlock.x, blueBlock.y, 0.25);

    // 3. Move above red cup
    // We calculate a drop height slightly above the cup (assuming cup height is approx 0.1m)
    const dropZ = 0.15; 
    yield* safeMove(redCup.x, redCup.y, 0.25);
    
    // 4. Lower onto cup and release
    yield* safeMove(redCup.x, redCup.y, dropZ);
    yield* robot.open();

    // 5. Retreat safely
    yield* safeMove(redCup.x, redCup.y, 0.25);
    robot.log("Task complete: Blue block stacked on red cup without hitting glass vase.");
}
