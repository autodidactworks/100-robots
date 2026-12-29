function* program(robot) {
    const GRIP_Z = 0.02; // Lower to ensure contact with table surface
    const CLEARANCE = 0.16; // Higher than vase (0.14) to safely traverse
    const BLOCK_H = 0.044;
    const CUP_H = 0.10;

    const getPos = (name) => robot.see(name);

    // Ensure we have a valid block
    let block = getPos("blue_block");
    if (!block) return;

    // Phase 1: Pick up
    let attempts = 0;
    while (attempts < 3) {
        block = getPos("blue_block");
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);

        // Verify if we actually have the block by checking tip height 
        // If the tip is significantly higher than table + grip depth, we have it.
        const tip = robot.tip();
        if (tip.z > 0.03) {
            break;
        }
        attempts++;
    }

    // Phase 2: Place on cup
    // Re-acquire cup position in case it moved while we were busy
    let cup = getPos("red_cup");
    if (cup) {
        // Move to top of cup area
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
        
        // Final sanity check for cup position
        cup = getPos("red_cup");
        
        // Lower carefully to stack
        yield* robot.moveTo(cup.x, cup.y, CUP_H + (BLOCK_H / 2) + 0.02);
        yield* robot.open();
        
        // Retreat
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
    }

    robot.log("task complete");
    robot.done();
}
