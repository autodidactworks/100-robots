function* program(robot) {
    const CLEARANCE_Z = 0.20;
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const GRIP_Z = 0.022;

    // Helper to move safely
    function* safeMove(x, y) {
        let current = robot.tip();
        if (current.z < CLEARANCE_Z) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
        }
        yield* robot.moveTo(x, y, CLEARANCE_Z);
    }

    // 1. Initial sense
    let block = robot.see('blue_block');
    let cup = robot.see('red_cup');

    // 2. Pick up the block
    yield* robot.open();
    yield* safeMove(block.x, block.y);
    yield* robot.moveTo(block.x, block.y, GRIP_Z);
    yield* robot.close();
    
    // Check if we actually picked it up (if tip is at height, we have it)
    yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
    let held = robot.tip();
    if (held.z < 0.1) {
        robot.log("Failed to pick up block");
        return; 
    }

    // 3. Move to cup, re-checking position in case cup moved
    cup = robot.see('red_cup');
    yield* safeMove(cup.x, cup.y);
    
    // 4. Place block
    let targetZ = CUP_HEIGHT + (BLOCK_SIZE / 2);
    yield* robot.moveTo(cup.x, cup.y, targetZ + 0.05); // Approach from above
    yield* robot.moveTo(cup.x, cup.y, targetZ);
    yield* robot.open();
    
    // 5. Retreat and finish
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
    
    robot.log("task complete");
    robot.done();
}
