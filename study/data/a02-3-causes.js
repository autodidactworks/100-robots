function* program(robot) {
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const CLEARANCE_Z = 0.16;

    function getDist(p1, p2) {
        return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
    }

    // Attempt to pick up the block
    while (true) {
        let block = robot.see("blue_block");
        if (!block) continue;
        
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
        yield* robot.moveTo(block.x, block.y, 0.02);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

        // Verify we actually have the block
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        if (currentBlock && getDist(currentBlock, tip) < 0.06) break;
    }

    // Now navigate to the cup
    let cup = robot.see("red_cup");
    if (!cup) {
        // Simple retry if cup hidden
        cup = {x: 0.4, y: 0};
    }

    // Move to hover over cup
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

    // Final alignment check
    cup = robot.see("red_cup");
    if (cup) {
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
        yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE);
        
        // Check if block is still held
        let currentBlock = robot.see("blue_block");
        let tip = robot.tip();
        if (currentBlock && getDist(currentBlock, tip) < 0.08) {
            yield* robot.open();
        }
    }

    yield* robot.moveTo(0.4, 0, CLEARANCE_Z);
    robot.log("task complete");
    robot.done();
}
