function* program(robot) {
    // Constants
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const CLEARANCE = 0.20; 

    // Helper: Safely move gripper
    function* safeMove(x, y, z) {
        const current = robot.tip();
        // Always maintain clearance when traveling over the table to avoid hitting the vase/cup
        if (current.z < CLEARANCE) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE);
        }
        yield* robot.moveTo(x, y, CLEARANCE);
        yield* robot.moveTo(x, y, z);
    }

    // Attempt loop to handle slipping or moving objects
    let attempts = 0;
    while (attempts < 5) {
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        
        if (!block || !cup) {
            yield* robot.open();
            attempts++;
            continue;
        }

        // 1. Approach and Grip
        yield* robot.open();
        yield* safeMove(block.x, block.y, 0.01);
        yield* robot.close();

        // 2. Verification: Did we actually catch the block? 
        // If the tip is significantly higher than the table, we likely have it.
        const tipAfter = robot.tip();
        if (tipAfter.z < 0.02) {
            attempts++;
            continue; 
        }

        // 3. Move to target with dynamic re-scanning
        // Objects might be moved during transit, so we check positions again
        const currentCup = robot.see("red_cup");
        if (!currentCup) { attempts++; continue; }

        yield* safeMove(currentCup.x, currentCup.y, CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.02);
        
        // 4. Final Descent
        yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
        yield* robot.open();

        // 5. Success Check
        yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);
        
        // Final sanity check: if the block is still at the cup's location
        const finalBlock = robot.see("blue_block");
        if (finalBlock && Math.abs(finalBlock.x - currentCup.x) < 0.03 && Math.abs(finalBlock.y - currentCup.y) < 0.03) {
            robot.log("task complete");
            robot.done();
            return;
        }
        
        attempts++;
    }
}
