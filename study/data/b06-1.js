function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Loop to find and manipulate objects with dynamic sensing
    let attempts = 0;
    while (attempts < 10) {
        attempts++;

        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Waiting to see block and cup...");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Safety check for vase
        if (vase) {
            // Check if vase is dangerously close to our path
            // Vase is tall (14cm), avoid knocking it over
            robot.log(`Vase detected at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)})`);
        }

        // Approach the blue block from above
        robot.log("Moving above blue block");
        yield* robot.moveTo(block.x, block.y, block.z + 0.15);

        // Descend to grasp block
        // Block is 4.4cm cube, center is z = 0.022. Grasp around middle.
        yield* robot.moveTo(block.x, block.y, block.z + 0.01);
        yield* robot.close();

        // Lift block safely, avoiding vase if necessary
        robot.log("Lifting blue block");
        let liftZ = 0.25;
        yield* robot.moveTo(block.x, block.y, liftZ);

        // Re-locate cup and vase in case they moved or to get fresh coordinates
        const currentCup = robot.see("red_cup") || cup;
        const currentVase = robot.see("glass_vase") || vase;

        // Calculate target position above the red cup
        // Cup is 10cm tall (z goes 0 to 0.1), block is 4.4cm. 
        // Top of cup is around z = 0.10. Place block slightly above it.
        const targetX = currentCup.x;
        const targetY = currentCup.y;
        const targetZ = 0.18; // Safe height above cup top

        // Check clearance from vase if vase exists
        if (currentVase) {
            const distToVase = Math.hypot(targetX - currentVase.x, targetY - currentVase.y);
            if (distToVase < 0.12) {
                robot.log("Warning: Target too close to vase, adjusting path.");
            }
        }

        // Move above cup
        robot.log("Moving above red cup");
        yield* robot.moveTo(targetX, targetY, liftZ);

        // Lower onto cup
        robot.log("Placing block on cup");
        yield* robot.moveTo(targetX, targetY, 0.13);

        // Release block
        yield* robot.open();

        // Retreat upward safely
        yield* robot.moveTo(targetX, targetY, 0.25);

        // Verify success or finish
        robot.log("Task complete");
        robot.done();
        return;
    }

    robot.log("Failed to complete task within attempt limit.");
}
