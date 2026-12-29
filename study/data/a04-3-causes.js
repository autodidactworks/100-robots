function* program(robot) {
    const CLEARANCE = 0.16;
    const BLOCK_HEIGHT = 0.044;
    const CUP_HEIGHT = 0.10;

    // Helper: Move to (x, y) at a safe height, then descend
    function* moveToSafe(x, y, z) {
        yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE);
        yield* robot.moveTo(x, y, CLEARANCE);
        yield* robot.moveTo(x, y, z);
    }

    // Phase 1: Pick up the block
    let success = false;
    for (let attempt = 0; attempt < 5 && !success; attempt++) {
        let block = robot.see("blue_block");
        yield* moveToSafe(block.x, block.y, 0.02);
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, 0.005);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);
        
        // Verify block is lifted (z should be > 0.04)
        let pos = robot.see("blue_block");
        if (pos && pos.z > 0.04) {
            success = true;
        }
    }

    // Phase 2: Place on cup
    if (success) {
        let cup = robot.see("red_cup");
        // Move to top of cup
        yield* moveToSafe(cup.x, cup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
        
        // Phase 3: Final Verification
        let finalBlock = robot.see("blue_block");
        let finalCup = robot.see("red_cup");
        let dist = Math.hypot(finalBlock.x - finalCup.x, finalBlock.y - finalCup.y);
        
        // If block is centered on cup (dist < 0.05m), task success
        if (dist < 0.05 && finalBlock.z > CUP_HEIGHT) {
            robot.log("task complete");
            robot.done();
        }
    }
}
