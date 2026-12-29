function* program(robot) {
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const CLEARANCE = 0.16; // Higher than the 14cm vase
    
    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");
    const vase = robot.see("glass_vase");

    if (!block || !cup || !vase) {
        robot.log("Missing objects");
        return;
    }

    // Move logic with obstacle awareness
    const safeMove = function*(targetX, targetY, targetZ) {
        // Always lift to clear vase and other obstacles before XY travel
        yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE);
        
        // Check if the straight line to target passes too close to the vase
        // If the vase is between start and end, shift path slightly
        const distToVase = Math.sqrt(Math.pow(targetX - vase.x, 2) + Math.pow(targetY - vase.y, 2));
        if (distToVase < 0.1) {
            // Arc move: dodge by moving to a point perpendicular to the vase
            const dodgeX = targetX + (vase.y - targetY) * 0.5;
            const dodgeY = targetY + (targetX - vase.x) * 0.5;
            yield* robot.moveTo(dodgeX, dodgeY, CLEARANCE);
        }
        
        yield* robot.moveTo(targetX, targetY, CLEARANCE);
        yield* robot.moveTo(targetX, targetY, targetZ);
    };

    // 1. Pickup
    yield* robot.open();
    yield* safeMove(block.x, block.y, 0.02);
    yield* robot.close();
    
    // 2. Lift immediately
    yield* robot.moveTo(block.x, block.y, CLEARANCE);

    // 3. Stack
    // Position slightly above the cup top
    yield* safeMove(cup.x, cup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
    
    yield* robot.open();
    
    // 4. Retract
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE);

    robot.log("task complete");
    robot.done();
}
