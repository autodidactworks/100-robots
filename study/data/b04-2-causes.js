function* program(robot) {
    robot.log("Starting robust stacking program.");

    // Ensure gripper starts open
    yield* robot.open();

    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    let hoverZ = 0.22; // Higher hover to avoid knocking things over
    let graspZ = 0.022; // Exact table level center for 4.4cm cube (4.4/2 = 2.2cm)

    // 1. Approach and grab the blue block safely
    robot.log("Moving above blue block.");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    robot.log("Lowering to blue block.");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper.");
    yield* robot.close();

    // Lift block safely
    robot.log("Lifting blue block.");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // Verify we actually caught the block by checking if tip is touching or if block position matches tip
    // Re-check positions dynamically to handle moved objects
    cup = robot.see("red_cup");
    block = robot.see("blue_block");

    // If block is missing or too far from tip, we failed the grab
    let tip = robot.tip();
    if (!block || Math.hypot(block.x - tip.x, block.y - tip.y) > 0.05) {
        robot.log("Error: Block slipped or was never grabbed.");
        return;
    }

    // 2. Plan path to cup, avoiding vase if necessary
    if (vase) {
        let midX = (tip.x + cup.x) / 2;
        let midY = (tip.y + cup.y) / 2;
        // If vase is close to our direct line, detour around it
        if (Math.hypot(vase.x - midX, vase.y - midY) < 0.15) {
            let detourY = vase.y > 0 ? vase.y + 0.18 : vase.y - 0.18;
            robot.log("Detouring around glass vase.");
            yield* robot.moveTo(midX, detourY, hoverZ);
        }
    }

    // 3. Move above the current cup position (re-checked in case it moved)
    cup = robot.see("red_cup");
    if (!cup) {
        robot.log("Error: Lost track of red cup.");
        return;
    }

    robot.log("Moving above red cup.");
    yield* robot.moveTo(cup.x, cup.y, hoverZ);

    // Cup is 10 cm tall (z = 0.10). Block is 4.4 cm. 
    // Stack top is around z = 0.14 - 0.145. Lower carefully.
    let stackZ = 0.145;
    robot.log("Lowering block onto red cup.");
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    // 4. Release block
    robot.log("Opening gripper.");
    yield* robot.open();

    // Retreat straight up to avoid dragging the block
    robot.log("Retreating arm.");
    yield* robot.moveTo(cup.x, cup.y, hoverZ);

    // Final verification: check if block is successfully on the cup
    block = robot.see("blue_block");
    cup = robot.see("red_cup");
    
    if (block && cup) {
        let dist = Math.hypot(block.x - cup.x, block.y - cup.y);
        // Block should be directly above cup (within ~5cm) and resting higher than the cup top (> 0.10)
        if (dist < 0.06 && block.z > 0.10) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Error: Stacking verification failed.");
}
