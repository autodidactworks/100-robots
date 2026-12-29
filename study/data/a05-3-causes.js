function* program(robot) {
    const BLOCK_HEIGHT = 0.044;
    const CUP_HEIGHT = 0.10;
    const SAFE_Z = 0.20;

    // Helper to check if the block is held
    function isHolding(block) {
        const tip = robot.tip();
        const dist = Math.sqrt((block.x - tip.x)**2 + (block.y - tip.y)**2);
        return dist < 0.03; // Tolerance for center
    }

    // Main loop: continue until the block is successfully stacked
    while (true) {
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        
        // 1. Pick up attempt
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, SAFE_Z);
        yield* robot.moveTo(block.x, block.y, BLOCK_HEIGHT / 2);
        yield* robot.close();

        // Verify if we actually have the block
        let currentBlock = robot.see("blue_block");
        yield* robot.moveTo(currentBlock.x, currentBlock.y, SAFE_Z);
        
        if (isHolding(currentBlock)) {
            // 2. Move to cup
            let targetCup = robot.see("red_cup");
            yield* robot.moveTo(targetCup.x, targetCup.y, SAFE_Z);
            
            // Check if block slipped during the transit to above the cup
            currentBlock = robot.see("blue_block");
            if (!isHolding(currentBlock)) continue; // Retry if dropped

            // 3. Final placement
            yield* robot.moveTo(targetCup.x, targetCup.y, CUP_HEIGHT + BLOCK_HEIGHT / 2);
            yield* robot.open();
            
            // Verify it's no longer in the gripper
            yield* robot.moveTo(targetCup.x, targetCup.y, SAFE_Z);
            let finalCheck = robot.see("blue_block");
            
            // If the block is now near the cup, success
            let distToCup = Math.sqrt((finalCheck.x - targetCup.x)**2 + (finalCheck.y - targetCup.y)**2);
            if (distToCup < 0.04) {
                robot.log("task complete");
                robot.done();
                return;
            }
        }
        // If we reach here, it either wasn't picked up or was dropped.
        // Loop repeats, re-evaluating positions.
    }
}
