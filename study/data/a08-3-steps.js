function* program(robot) {
    const CUP_H = 0.10;
    const BLOCK_H = 0.044;
    const CLEARANCE = 0.16;

    // Helper: Move while avoiding the center of the table (0,0) or known obstructions
    // We use a high Z-arc to clear the vase (14cm) and cup (10cm)
    const safeMove = function* (x, y, z) {
        yield* robot.moveTo(x, y, CLEARANCE);
        yield* robot.moveTo(x, y, z);
    };

    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");
    const vase = robot.see("glass_vase");

    if (!block || !cup || !vase) return;

    // 1. Pick up block
    yield* robot.open();
    yield* safeMove(block.x, block.y, 0.022); 
    yield* robot.close();

    // 2. Verify block is held (Check if tip is near block position)
    let b = robot.see("blue_block");
    let t = robot.tip();
    if (Math.hypot(b.x - t.x, b.y - t.y) > 0.05) {
        // Retry once if slip occurred
        yield* robot.open();
        yield* safeMove(b.x, b.y, 0.022);
        yield* robot.close();
    }

    // 3. Move to Cup (Re-poll in case it moved)
    const currentCup = robot.see("red_cup");
    
    // Check if path to cup hits vase
    // Calculate a point that deviates from the direct line if vase is in the way
    let dx = currentCup.x - t.x;
    let dy = currentCup.y - t.y;
    let midX = (t.x + currentCup.x) / 2;
    let midY = (t.y + currentCup.y) / 2;
    
    // Simple obstacle avoidance: if vase is near the path, nudge the path
    if (Math.hypot(vase.x - midX, vase.y - midY) < 0.1) {
        midX += (vase.y > 0) ? -0.1 : 0.1;
    }

    yield* robot.moveTo(midX, midY, CLEARANCE);
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);
    yield* robot.moveTo(currentCup.x, currentCup.y, CUP_H + (BLOCK_H / 2));

    // 4. Final Placement
    yield* robot.open();
    yield* robot.moveTo(currentCup.x, currentCup.y, CLEARANCE);

    robot.log("task complete");
    robot.done();
}
