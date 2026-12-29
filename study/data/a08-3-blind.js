function* program(robot) {
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const CLEARANCE = 0.16; 

    // Helper: Safely move to (x, y, z) avoiding the vase
    const safeMove = function*(targetX, targetY, targetZ) {
        // 1. Always lift to clearance height first to avoid collisions
        yield* robot.moveTo(robot.tip().x, robot.tip().y, CLEARANCE);

        // 2. Check for vase collision on the horizontal path
        const start = robot.tip();
        const vase = robot.see("glass_vase");
        
        // Calculate distance from vase to line segment (start, target)
        // Simple heuristic: if vase is close to the midpoint of the path
        const midX = (start.x + targetX) / 2;
        const midY = (start.y + targetY) / 2;
        const dist = Math.sqrt(Math.pow(midX - vase.x, 2) + Math.pow(midY - vase.y, 2));

        if (dist < 0.15) { 
            // If path is too close, detour to a safe waypoint
            // Move 20cm away from the vase in a perpendicular direction
            const dirX = vase.x - midX;
            const dirY = vase.y - midY;
            const detourX = midX - dirY * 2;
            const detourY = midY + dirX * 2;
            yield* robot.moveTo(detourX, detourY, CLEARANCE);
        }

        // 3. Move to target XY at clearance, then descend
        yield* robot.moveTo(targetX, targetY, CLEARANCE);
        yield* robot.moveTo(targetX, targetY, targetZ);
    };

    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");

    if (!block || !cup) {
        robot.log("Objects missing");
        return;
    }

    // Execution
    yield* robot.open();
    yield* safeMove(block.x, block.y, 0.02); // Grab block
    yield* robot.close();
    
    // Refresh cup position in case of slight changes/error
    const finalCup = robot.see("red_cup");
    yield* safeMove(finalCup.x, finalCup.y, CUP_HEIGHT + (BLOCK_SIZE / 2));
    
    yield* robot.open();
    yield* robot.moveTo(finalCup.x, finalCup.y, CLEARANCE);

    robot.log("task complete");
    robot.done();
}
