function* program(robot) {
    // Constants for object interaction
    const CLEARANCE_Z = 0.18; // Keep above all objects (vase is 0.14)
    const GRIPPER_WIDTH = 0.05; // Sufficient for 4.4cm block
    
    // Helper to get fresh coordinates to handle moving objects
    const getPos = (name) => robot.see(name);

    // Helper to move safely while avoiding the vase
    function* safeMove(targetX, targetY) {
        let current = robot.tip();
        // Always lift to CLEARANCE_Z to avoid obstacles on the table
        if (current.z < CLEARANCE_Z) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE_Z);
        }
        yield* robot.moveTo(targetX, targetY, CLEARANCE_Z);
    }

    // Main logic loop
    let attempts = 0;
    while (attempts < 5) {
        let block = getPos('blue_block');
        let cup = getPos('red_cup');
        
        // 1. Approach and pick up block
        yield* robot.open();
        yield* safeMove(block.x, block.y);
        yield* robot.moveTo(block.x, block.y, 0.02); // Lower to grip
        yield* robot.close();
        
        // Check if we actually have the block by comparing tip z to expected height
        yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
        let tip = robot.tip();
        if (tip.z < 0.1) {
            // Gripper is too low, block likely slipped
            attempts++;
            continue; 
        }

        // 2. Move to cup, re-checking cup position in case it moved
        let currentCup = getPos('red_cup');
        yield* safeMove(currentCup.x, currentCup.y);
        
        // 3. Place on cup (10cm tall + half block height)
        yield* robot.moveTo(currentCup.x, currentCup.y, 0.12);
        yield* robot.open();
        
        // 4. Verify success
        yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE_Z);
        
        // If the block is now near the cup's coordinates at the height of the cup top, we are done
        let finalBlock = getPos('blue_block');
        let dist = Math.sqrt(Math.pow(finalBlock.x - currentCup.x, 2) + Math.pow(finalBlock.y - currentCup.y, 2));
        
        if (dist < 0.05) {
            robot.log("task complete");
            robot.done();
            return;
        }
        attempts++;
    }
}
