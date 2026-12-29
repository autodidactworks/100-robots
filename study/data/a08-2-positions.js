function* program(robot) {
    const BLOCK_SIZE = 0.044;
    const CUP_RADIUS = 0.031;
    const CLEARANCE = 0.16;

    const isNear = (p1, p2, dist) => Math.hypot(p1.x - p2.x, p1.y - p2.y) < dist;

    // Main control loop
    for (let attempt = 0; attempt < 5; attempt++) {
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        // Success condition: Block is near center of cup, raised by cup height
        if (block && cup && isNear(block, cup, 0.02) && Math.abs(block.z - (0.1 + BLOCK_SIZE/2)) < 0.02) {
            robot.log("task complete");
            robot.done();
            return;
        }

        // 1. Pick up block
        yield* robot.open();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);
        yield* robot.moveTo(block.x, block.y, 0.01);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, CLEARANCE);

        // 2. Refresh positions to account for drift
        cup = robot.see("red_cup");
        vase = robot.see("glass_vase");

        // 3. Move to cup with simple avoidance
        // If the path to cup is blocked by vase, move via an intermediate point
        let targetX = cup.x;
        let targetY = cup.y;
        
        // Safety: check if vase is between current pos and cup
        if (isNear({x: (robot.tip().x + targetX)/2, y: (robot.tip().y + targetY)/2}, vase, 0.12)) {
            // Divert to a safer coordinate
            yield* robot.moveTo(targetX + 0.15, targetY + 0.15, CLEARANCE);
        }

        yield* robot.moveTo(targetX, targetY, CLEARANCE);
        yield* robot.moveTo(targetX, targetY, 0.1 + BLOCK_SIZE/2);
        
        yield* robot.open();
        yield* robot.moveTo(targetX, targetY, CLEARANCE);
    }
}
