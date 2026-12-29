function* program(robot) {
    const SAFE_Z = 0.20; // Height to clear vase and cup
    const GRIP_Z = 0.015; // Z for grabbing
    const PLACE_Z = 0.16; // Z for dropping onto 10cm cup
    const TOLERANCE = 0.03;

    // Helper to check if block is likely held (based on tip height)
    const isHolding = () => robot.tip().z > 0.05;

    while (true) {
        let block = robot.see('blue_block');
        let cup = robot.see('red_cup');

        // Phase 1: Ensure we have the block
        if (!isHolding()) {
            yield* robot.open();
            // Move safely to above block
            yield* robot.moveTo(block.x, block.y, SAFE_Z);
            // Descend to grab
            yield* robot.moveTo(block.x, block.y, GRIP_Z);
            yield* robot.close();
            yield* robot.moveTo(block.x, block.y, SAFE_Z);
            
            // Re-verify if we actually caught it
            if (!isHolding()) continue; 
        }

        // Phase 2: Move toward the cup, but update target dynamically
        cup = robot.see('red_cup');
        yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

        // Phase 3: Final Approach and Placement
        // Re-check cup position one last time just before descending
        cup = robot.see('red_cup');
        yield* robot.moveTo(cup.x, cup.y, PLACE_Z);
        
        // Final precision check: if the cup moved significantly while we were descending, 
        // abort and restart to prevent knocking the vase or missing the cup
        let currentCup = robot.see('red_cup');
        if (Math.abs(currentCup.x - cup.x) > TOLERANCE || Math.abs(currentCup.y - cup.y) > TOLERANCE) {
            continue; 
        }

        yield* robot.open();
        yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

        // Phase 4: Validate success
        // If block is now near the cup's coordinates and not on the table, task is done
        let finalBlock = robot.see('blue_block');
        if (Math.abs(finalBlock.x - cup.x) < 0.04 && Math.abs(finalBlock.y - cup.y) < 0.04) {
            robot.log("task complete");
            robot.done();
            return;
        }
        
        // If not successful, loop continues and restarts the logic
    }
}
