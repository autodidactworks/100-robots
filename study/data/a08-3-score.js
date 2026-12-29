function* program(robot) {
    /**
     * CAUSES OF FAILURE:
     * 1. Slipping: The block is 4.4cm. A grip at 1cm is risky. Gripping at 2.2cm is center-mass.
     * 2. Moving Objects: The code needs to re-verify object positions immediately before 
     *    interaction, not just once at the start.
     * 3. Collision: The vase is 14cm tall. A clearance of 20cm is safe.
     * 4. Verification: robot.see() works even after the block is lifted. We must track
     *    the block's position relative to the gripper to ensure it hasn't slipped.
     */

    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const CLEARANCE = 0.20;

    for (let attempt = 0; attempt < 10; attempt++) {
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        if (!block || !cup) continue;

        // 1. Approach and Grip
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);
        yield* robot.moveTo(block.x, block.y, BLOCK_SIZE / 2);
        yield* robot.close();

        // Check if block is actually held
        const tipAfterGrip = robot.tip();
        const blockAfterGrip = robot.see("blue_block");
        if (!blockAfterGrip || Math.abs(blockAfterGrip.z - tipAfterGrip.z) > 0.03) {
            continue; // Slippage detected
        }

        // 2. Move to Cup (Re-check cup position as it might have moved)
        const currentCup = robot.see("red_cup");
        if (!currentCup) continue;

        yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);
        
        // 3. Final alignment and stack
        // Stack height: Cup top + half block height. 
        // Move slightly above first to ensure precision.
        yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_SIZE);
        yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_SIZE / 2);
        
        yield* robot.open();
        
        // 4. Retract and verify
        yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);
        
        const finalBlock = robot.see("blue_block");
        const finalCup = robot.see("red_cup");
        
        // Check if block is resting on the cup
        if (finalBlock && finalCup && 
            Math.abs(finalBlock.x - finalCup.x) < 0.04 && 
            Math.abs(finalBlock.y - finalCup.y) < 0.04 &&
            finalBlock.z >= CUP_HEIGHT) {
            
            robot.log("task complete");
            robot.done();
            return;
        }
    }
}
