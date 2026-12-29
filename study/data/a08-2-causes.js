function* program(robot) {
    const GRIP_Z = 0.03;
    const SAFE_Z = 0.20; // Higher lift for safer movement
    const BLOCK_HEIGHT = 0.044;
    const CUP_HEIGHT = 0.10;
    const PLACE_Z = CUP_HEIGHT + (BLOCK_HEIGHT / 2);

    const getDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    let held = false;
    while (!held) {
        let block = robot.see("blue_block");
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, SAFE_Z);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        
        // Verify grasp
        let tip = robot.tip();
        if (getDist(tip, robot.see("blue_block")) < 0.05) held = true;
    }

    // Move to cup area with a high arc to avoid knocking things over
    let cup = robot.see("red_cup");
    yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

    // Dynamic update: refresh cup position before final descent
    cup = robot.see("red_cup");
    yield* robot.moveTo(cup.x, cup.y, PLACE_Z + 0.05); // Approach
    yield* robot.moveTo(cup.x, cup.y, PLACE_Z);

    // Verify block is still held before releasing
    let tip = robot.tip();
    let currentBlock = robot.see("blue_block");
    if (currentBlock && getDist(tip, currentBlock) < 0.06) {
        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
        robot.log("task complete");
        robot.done();
    } else {
        // If lost, loop or handle error
        robot.log("Block lost, restarting");
        yield* program(robot);
    }
}
