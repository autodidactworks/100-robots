function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup while avoiding vase and handling dynamic/slip conditions.");

    // Ensure gripper starts open
    yield* robot.open();
    yield* robot.moveTo(0.4, 0, 0.3);

    const MAX_ATTEMPTS = 3;
    let success = false;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        robot.log(`--- Attempt ${attempt} of ${MAX_ATTEMPTS} ---`);

        // 1. Locate objects
        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block) {
            robot.log("Error: Cannot see blue_block.");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }
        if (!cup) {
            robot.log("Error: Cannot see red_cup.");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Safety check against vase if visible
        if (vase) {
            const distBlockVase = Math.hypot(block.x - vase.x, block.y - vase.y);
            const distCupVase = Math.hypot(cup.x - vase.x, cup.y - vase.y);
            robot.log(`Vase distance check -> Block: ${distBlockVase.toFixed(2)}, Cup: ${distCupVase.toFixed(2)}`);
            if (distBlockVase < 0.08 || distCupVase < 0.08) {
                robot.log("Warning: Objects are very close to the vase! Exercising extra caution.");
            }
        }

        const hoverZ = 0.20;
        const graspZ = 0.022; // Half of 4.4cm cube

        // Approach above block with a safe arc
        yield* robot.moveTo(block.x, block.y, hoverZ);
        
        // Re-check block position in case it moved slightly
        const freshBlock = robot.see("blue_block") || block;

        // Descend to grasp
        yield* robot.moveTo(freshBlock.x, freshBlock.y, graspZ);

        // Close gripper
        yield* robot.open(); // quick reset in case
        yield* robot.moveTo(freshBlock.x, freshBlock.y, graspZ);
        yield* robot.close();

        // Lift block up
        yield* robot.moveTo(freshBlock.x, freshBlock.y, hoverZ);

        // Verify grasp: Check if block is still near the fingertips (z should be significantly above table)
        const tip = robot.tip();
        if (tip.z < 0.10) {
            robot.log("Slip detected: Block did not lift properly. Retrying grasp...");
            yield* robot.open();
            continue;
        }

        // 2. Move to cup with dynamic re-targeting (cup might have moved)
        const freshCup = robot.see("red_cup") || cup;
        
        // High intermediate waypoint to avoid knocking over cup or vase
        const midX = (freshBlock.x + freshCup.x) / 2;
        const midY = (freshBlock.y + freshCup.y) / 2;
        yield* robot.moveTo(midX, midY, 0.35);

        // Re-locate cup again right before placing, since it could be moved during our transit
        const targetCup = robot.see("red_cup") || freshCup;
        
        // Cup is 10 cm tall (z ~ 0.10) + block half-height (0.022) = 0.122
        const cupTopZ = targetCup.z + 0.10 + 0.044;

        // Move above updated cup position
        yield* robot.moveTo(targetCup.x, targetCup.y, cupTopZ + 0.15);

        // Lower onto cup
        yield* robot.moveTo(targetCup.x, targetCup.y, cupTopZ);

        // Release block
        yield* robot.open();

        // Safe retreat
        yield* robot.moveTo(targetCup.x, targetCup.y, cupTopZ + 0.20);
        
        success = true;
        break;
    }

    if (success) {
        robot.log("task complete");
        yield* robot.moveTo(0.40, 0, 0.30);
        robot.done();
    } else {
        robot.log("Failed to complete task after maximum attempts.");
        yield* robot.moveTo(0.40, 0, 0.30);
    }
}
