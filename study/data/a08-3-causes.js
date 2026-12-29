function* program(robot) {
    const GRIP_Z = 0.03;
    const SAFE_Z = 0.20;
    const BLOCK_HEIGHT = 0.044;
    const CUP_HEIGHT = 0.10;
    const PLACE_Z = CUP_HEIGHT + (BLOCK_HEIGHT / 2);

    // Helper: Distance between two points
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    // Helper: Check if block is held by comparing tip and block center
    const isHolding = () => {
        const block = robot.see("blue_block");
        const tip = robot.tip();
        return block && dist(block, tip) < 0.04;
    };

    let attempts = 0;
    while (attempts < 5) {
        // 1. Get Block
        let block = robot.see("blue_block");
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, SAFE_Z);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();

        // 2. Verify Grasp
        if (!isHolding()) {
            attempts++;
            continue;
        }

        // 3. Move to Cup
        let cup = robot.see("red_cup");
        // Move high to clear the vase
        yield* robot.moveTo(robot.tip().x, robot.tip().y, SAFE_Z);
        yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

        // 4. Final adjustment and placement
        // Refresh cup position in case it moved
        cup = robot.see("red_cup");
        yield* robot.moveTo(cup.x, cup.y, PLACE_Z + 0.05);
        yield* robot.moveTo(cup.x, cup.y, PLACE_Z);

        // Verify holding before drop
        if (isHolding()) {
            yield* robot.open();
            yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
            
            // Final check: did the block land on the cup?
            let finalBlock = robot.see("blue_block");
            let finalCup = robot.see("red_cup");
            if (finalBlock && finalCup && dist(finalBlock, finalCup) < 0.04) {
                robot.log("task complete");
                robot.done();
                return;
            }
        }
        
        // If we get here, something went wrong (slip or misalignment)
        yield* robot.open();
        attempts++;
    }
}
