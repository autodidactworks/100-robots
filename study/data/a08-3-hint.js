function* program(robot) {
    const GRIP_Z = 0.02;
    const CLEARANCE = 0.16;
    const PLACE_Z = 0.10 + (0.044 / 2);

    const isHolding = () => {
        // If the tip is at our travel height, we are likely holding the block
        return robot.tip().z > 0.08;
    };

    // Attempt to pick up the blue block
    let picked = false;
    while (!picked) {
        let block = robot.see("blue_block");
        if (!block) continue;

        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);

        if (isHolding()) {
            picked = true;
        }
    }

    // Attempt to place on the red cup
    let placed = false;
    while (!placed) {
        let cup = robot.see("red_cup");
        if (!cup) continue;

        // Move above the cup's current location
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE);

        // Re-check cup position right before descent to account for movement
        cup = robot.see("red_cup");
        
        // Final descent and release
        yield* robot.moveTo(cup.x, cup.y, PLACE_Z);
        yield* robot.open();
        
        // Verify we dropped the block (tip should be back at CLEARANCE)
        yield* robot.moveTo(cup.x, cup.y, CLEARANCE);
        
        if (!isHolding()) {
            placed = true;
        } else {
            // If we still have it, we failed to clear the block, move away and try again
            yield* robot.moveTo(0.2, 0.2, CLEARANCE);
        }
    }

    robot.log("task complete");
    robot.done();
}
