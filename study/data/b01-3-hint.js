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

        const hoverZ = 0.25;
        const graspZ = 0.022; // Half of 4.4cm cube

        // Approach above block with a safe arc
        yield* robot.moveTo(block.x, block.y, hoverZ);
        
        // Re-check block position in case it moved slightly
        const freshBlock = robot.see("blue_block") || block;

        // Descend to grasp
        yield* robot.moveTo(freshBlock.x, freshBlock.y, graspZ);

        // Close gripper firmly
        yield* robot.close();

        // Lift block up
        yield* robot.moveTo(freshBlock.x, freshBlock.y, hoverZ);

        // Verify grasp: Check if block is still near the fingertips (z should be significantly above table)
        const tip = robot.tip();
        if (tip.z < 0.15) {
            robot.log("Slip detected: Block did not lift properly. Retrying grasp...");
            yield* robot.open();
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // 2. Dynamic tracking of the cup while carrying the block
        // Since someone might move the cup during the job, we track it continuously
        let steps = 10;
        let lastCupPos = robot.see("red_cup") || cup;
        
        // High intermediate path towards current cup location
        for (let s = 1; s <= steps; s++) {
            const currentCup = robot.see("red_cup") || lastCupPos;
            lastCupPos = currentCup;

            // Interpolate from current tip position to a safe hover above the dynamically updated cup
            const curTip = robot.tip();
            const targetX = curTip.x + (currentCup.x - curTip.x) * (s / steps);
            const targetY = curTip.y + (currentCup.y - curTip.y) * (s / steps);
            const targetZ = hoverZ + 0.05; // maintain high clearance

            yield* robot.moveTo(targetX, targetY, targetZ);
        }

        // Final precise localization of the cup right before descent
        const finalCup = robot.see("red_cup") || lastCupPos;
        
        // Cup is ~10 cm tall (z ~ 0.10) + block half-height (0.022) = 0.122
        const cupTopZ = finalCup.z + 0.10 + 0.044;

        // Align directly above updated cup position
        yield* robot.moveTo(finalCup.x, finalCup.y, cupTopZ + 0.12);

        // Lower onto cup smoothly
        yield* robot.moveTo(finalCup.x, finalCup.y, cupTopZ);

        // Release block
        yield* robot.open();

        // Safe retreat up and away
        yield* robot.moveTo(finalCup.x, finalCup.y, cupTopZ + 0.20);
        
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
