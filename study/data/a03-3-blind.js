function* program(robot) {
    const SAFE_Z = 0.18; // Enough to clear the 14cm vase (0.14m)
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;

    // Helper: Safely navigate to (tx, ty) by avoiding the path of the glass_vase
    function* navigateTo(tx, ty) {
        let tip = robot.tip();
        let vase = robot.see('glass_vase');
        
        // Check if the straight-line path (top-down view) intersects the vase
        // Simple heuristic: if the vase is roughly between current and target
        let midX = (tip.x + tx) / 2;
        let midY = (tip.y + ty) / 2;
        let distToVase = Math.sqrt(Math.pow(midX - vase.x, 2) + Math.pow(midY - vase.y, 2));

        if (distToVase < 0.15) { // If vase is too close to our path
            yield* robot.moveTo(tip.x, tip.y, SAFE_Z);
            // Move to an offset point to curve around the vase
            yield* robot.moveTo(tx, tip.y, SAFE_Z); 
        } else {
            yield* robot.moveTo(tip.x, tip.y, SAFE_Z);
            yield* robot.moveTo(tx, ty, SAFE_Z);
        }
    }

    // 1. Get objects
    let block = robot.see('blue_block');
    let cup = robot.see('red_cup');

    // 2. Pick up the block
    yield* robot.open();
    yield* navigateTo(block.x, block.y);
    yield* robot.moveTo(block.x, block.y, 0.02); // Just above table
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, SAFE_Z);

    // 3. Move to the cup
    // Re-acquire cup position in case it shifted or wasn't tracked precisely
    cup = robot.see('red_cup');
    yield* navigateTo(cup.x, cup.y);

    // 4. Place the block
    // Cup is 10cm, block is 4.4cm. Top of cup is 0.10. 
    // We aim for 0.10 + 0.022 = 0.122 to sit on top.
    yield* robot.moveTo(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.02);
    yield* robot.open();

    // 5. Retreat and finish
    yield* robot.moveTo(cup.x, cup.y, SAFE_Z);
    robot.log("task complete");
    robot.done();
}
