function* program(robot) {
    // The previous failures were due to two things:
    // 1. Moving the block to a coordinate that was cached, while the cup moved (false success).
    // 2. Not verifying if the block is actually on the cup after dropping it.
    
    const CLEARANCE_Z = 0.16; // Safely above vase (0.14) and cup (0.10)
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;

    while (true) {
        // 1. Fetch current positions
        let block = robot.see('blue_block');
        let cup = robot.see('red_cup');

        // 2. Pick up block
        yield* robot.open();
        // Approach from above to avoid side-swiping the vase
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
        yield* robot.moveTo(block.x, block.y, 0.01); 
        yield* robot.close();
        
        // 3. Verify grip: if tip is not lifted, the block slipped
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
        let tip = robot.tip();
        if (tip.z < 0.10) {
            continue; // Retry
        }

        // 4. Move to current cup position
        cup = robot.see('red_cup');
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
        
        // 5. Place on top
        yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
        yield* robot.open();
        
        // 6. Retract
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

        // 7. Verification: check if the block is actually on the cup
        // Re-poll the block position; it should now be at the cup's coordinates
        let finalBlock = robot.see('blue_block');
        let finalCup = robot.see('red_cup');
        
        let dx = finalBlock.x - finalCup.x;
        let dy = finalBlock.y - finalCup.y;
        let dist = Math.sqrt(dx * dx + dy * dy);

        // If the block is within a small threshold of the cup and is at the correct height
        if (dist < 0.04 && finalBlock.z >= CUP_HEIGHT) {
            robot.log("task complete");
            robot.done();
            return;
        }
        // If not, it likely fell or missed; loop will restart
    }
}
