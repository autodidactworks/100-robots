function* program(robot) {
    const BLOCK_HEIGHT = 0.044;
    const CUP_HEIGHT = 0.10;
    const GRIP_Z = 0.03;
    const CLEARANCE = 0.15;
    const DIST_THRESHOLD = 0.05; // 5cm tolerance for success

    while (true) {
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        
        // Check if block is already on the cup
        const dx = block.x - cup.x;
        const dy = block.y - cup.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 0.03 && Math.abs(block.z - (cup.z + CUP_HEIGHT)) < 0.02) {
            robot.log("task complete");
            robot.done();
            return;
        }

        // Try to pick up the block
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        
        // Verify we actually caught it (if tips touch, we have it)
        const tip = robot.tip();
        const b = robot.see("blue_block");
        const held = Math.sqrt(Math.pow(tip.x - b.x, 2) + Math.pow(tip.y - b.y, 2)) < 0.03;

        if (held) {
            // Re-acquire cup position before moving
            const currentCup = robot.see("red_cup");
            yield* robot.moveTo(tip.x, tip.y, CLEARANCE);
            yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);
            yield* robot.moveTo(currentCup.x, currentCup.y, currentCup.z + CUP_HEIGHT + BLOCK_HEIGHT / 2);
            yield* robot.open();
            yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);
        }
        
        // If not held or placed, the loop restarts and re-scans the environment
    }
}
