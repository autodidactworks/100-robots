function* program(robot) {
    const HOVER_Z = 0.25;
    const GRIP_Z = 0.02;

    // Helper to check if we are holding the block (simple check: if block moves with us)
    function* ensureGrip() {
        let block = robot.see('blue_block');
        let tip = robot.tip();
        // If the block is right under our gripper, assume we have it
        return Math.sqrt((tip.x - block.x)**2 + (tip.y - block.y)**2) < 0.03;
    }

    // Main Loop
    while (true) {
        let cup = robot.see('red_cup');
        let block = robot.see('blue_block');
        
        // If the block is already effectively on the cup, we are done
        if (Math.sqrt((block.x - cup.x)**2 + (block.y - cup.y)**2) < 0.02 && block.z > 0.05) {
            break;
        }

        // 1. Move to block and pick up
        yield* robot.moveTo(block.x, block.y, HOVER_Z);
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, HOVER_Z);

        // 2. Verify grip
        if (!(yield* ensureGrip())) {
            robot.log("Grip failed, retrying...");
            continue;
        }

        // 3. Move to cup, updating target position dynamically
        cup = robot.see('red_cup');
        yield* robot.moveTo(cup.x, cup.y, HOVER_Z);
        yield* robot.moveTo(cup.x, cup.y, 0.12); // Height of cup + bit
        yield* robot.open();
        
        // 4. Retreat
        yield* robot.moveTo(cup.x, cup.y, HOVER_Z);
        
        // Verify success
        block = robot.see('blue_block');
        cup = robot.see('red_cup');
        if (Math.abs(block.x - cup.x) < 0.03 && Math.abs(block.y - cup.y) < 0.03) {
            robot.log("Task complete.");
            break;
        }
    }
}
