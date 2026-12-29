function* program(robot) {
    const CLEARANCE = 0.20; // Increased height to safely clear vase/cup
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;

    // Helper: Move to (x,y,z) with safe arc path
    function* moveSafe(x, y, z) {
        let current = robot.tip();
        // Always raise to clear before moving XY
        yield* robot.moveTo(current.x, current.y, CLEARANCE);
        yield* robot.moveTo(x, y, CLEARANCE);
        yield* robot.moveTo(x, y, z);
    }

    // Attempt up to 3 times to account for mishaps
    for (let attempt = 0; attempt < 3; attempt++) {
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block || !cup) continue;

        // 1. Pick up the block
        yield* robot.open();
        yield* moveSafe(block.x, block.y, 0.02);
        yield* robot.close();

        // Verify we actually have the block
        let tip = robot.tip();
        let blockNow = robot.see("blue_block");
        if (Math.hypot(tip.x - blockNow.x, tip.y - blockNow.y) > 0.05) {
            yield* robot.open();
            continue; 
        }

        // 2. Move to cup, re-checking cup position in case it moved
        cup = robot.see("red_cup");
        yield* moveSafe(cup.x, cup.y, CLEARANCE);
        
        // 3. Precise placement
        // Lower slowly to drop
        yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + BLOCK_SIZE + 0.01);
        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE);

        // Final verification: If block is near the cup, we succeeded
        let b = robot.see("blue_block");
        let c = robot.see("red_cup");
        if (b && c && Math.hypot(b.x - c.x, b.y - c.y) < 0.05) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }
}
