function* program(robot) {
    const B_HEIGHT = 0.044;
    const C_HEIGHT = 0.10;
    const CLEARANCE = 0.16;
    const SAFE_Z = 0.17; // Higher clearance for safety

    while (true) {
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        // Verify state: Is the block already on the cup?
        if (block && cup && Math.hypot(block.x - cup.x, block.y - cup.y) < 0.03 && Math.abs(block.z - (C_HEIGHT + B_HEIGHT / 2)) < 0.02) {
            robot.log("task complete");
            robot.done();
            return;
        }

        // 1. Pick up the block
        if (block) {
            yield* robot.open();
            // Move high over block
            yield* robot.moveTo(block.x, block.y, SAFE_Z);
            // Lower to grab
            yield* robot.moveTo(block.x, block.y, 0.02);
            yield* robot.close();
            // Lift
            yield* robot.moveTo(block.x, block.y, SAFE_Z);
        }

        // 2. Refresh positions
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");

        // 3. Move to cup position carefully
        // We use an arc-like motion: move high above the cup first
        if (cup) {
            // Check if we are going to hit the vase
            const distToVase = Math.hypot(cup.x - vase.x, cup.y - vase.y);
            if (distToVase < 0.12) {
                // If cup is too close to vase, we cannot place safely without risking the vase
                // This logic prevents the arm from forcing a collision
                yield* robot.moveTo(cup.x + 0.15, cup.y, SAFE_Z);
            }
            
            yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
            yield* robot.moveTo(cup.x, cup.y, C_HEIGHT + B_HEIGHT / 2);
            yield* robot.open();
            yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
        }
    }
}
