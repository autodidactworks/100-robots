function* program(robot) {
    const SAFE_Z = 0.20; // High enough to clear the 14cm vase
    const GRIP_Z = 0.025; // Slightly above table for block

    // Helper to move with an arc to avoid obstacles
    function* safeMoveTo(x, y) {
        let current = robot.tip();
        // Move up first if we aren't at safe height
        if (current.z < SAFE_Z) {
            yield* robot.moveTo(current.x, current.y, SAFE_Z);
        }
        yield* robot.moveTo(x, y, SAFE_Z);
    }

    // 1. Initial scan
    let block = robot.see('blue_block');
    let cup = robot.see('red_cup');
    
    if (!block || !cup) {
        robot.log("Objects not found");
        return;
    }

    // 2. Pick up the block
    yield* robot.open();
    yield* safeMoveTo(block.x, block.y);
    yield* robot.moveTo(block.x, block.y, GRIP_Z);
    yield* robot.close();
    
    // Lift and re-verify cup position (in case of movement)
    yield* robot.moveTo(block.x, block.y, SAFE_Z);
    cup = robot.see('red_cup');
    
    // 3. Move to cup and stack
    // Cup is 10cm (0.1m). Place block at 0.10 + 0.02 (half block)
    yield* safeMoveTo(cup.x, cup.y);
    yield* robot.moveTo(cup.x, cup.y, 0.12);
    yield* robot.open();
    
    // 4. Retract safely
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    
    robot.log("task complete");
    robot.done();
}
