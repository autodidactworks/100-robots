function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    let attempts = 0;
    while (attempts < 15) {
        attempts++;

        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Waiting to see block and cup... scanning.");
            // Move to a neutral observation pose to help sensors if needed
            yield* robot.moveTo(0.4, 0.0, 0.3);
            continue;
        }

        robot.log(`Found block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        robot.log(`Found cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        if (vase) {
            robot.log(`Found vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)})`);
        }

        // Define a safe intermediate waypoint to avoid knocking over the vase.
        // If the vase is present and lies roughly between start/block and cup, 
        // we arc around it (e.g., via a positive Y offset or standardized safe corridor).
        let viaY = 0.0;
        if (vase) {
            // If vase is close to the direct path between block and cup, push waypoint away from vase.
            const midY = (block.y + cup.y) / 2;
            if (Math.abs(vase.y - midY) < 0.15) {
                // Shift away from vase's Y position
                viaY = vase.y > 0 ? vase.y - 0.25 : vase.y + 0.25;
                robot.log(`Vase obstruction detected on direct path. Routing via Y = ${viaY.toFixed(2)}`);
            }
        }

        // 1. Approach above the blue block safely with an arc/waypoint if needed
        yield* robot.moveTo(block.x, block.y, 0.25);

        // 2. Descend to grasp the blue block
        // Block is 4.4cm cube. Center is at block.z (approx 0.022). 
        // Grasp slightly above the table to avoid scraping, e.g., z = 0.025
        yield* robot.moveTo(block.x, block.y, Math.max(block.z, 0.025));
        
        // Close gripper to grab block
        yield* robot.close();

        // Small pause/lift to ensure grip
        yield* robot.moveTo(block.x, block.y, 0.20);

        // 3. Move via safe intermediate waypoint if a detour is needed
        if (viaY !== 0.0) {
            yield* robot.moveTo((block.x + cup.x) / 2, viaY, 0.25);
        }

        // 4. Approach above the red cup
        // Cup is 10cm tall (z ~ 0.10). Place block smoothly right on top (z ~ 0.12 + half block = ~0.14)
        const placeX = cup.x;
        const placeY = cup.y;
        const placeZ = 0.15; // Safe drop height to avoid toppling the cup

        yield* robot.moveTo(placeX, placeY, 0.25);
        yield* robot.moveTo(placeX, placeY, placeZ);

        // 5. Release block
        yield* robot.open();

        // 6. Retract safely straight up
        yield* robot.moveTo(placeX, placeY, 0.30);

        robot.log("task complete");
        robot.done();
        return;
    }

    robot.log("Failed to complete task within max attempts.");
}
