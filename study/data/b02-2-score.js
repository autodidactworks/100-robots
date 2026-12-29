function* program(robot) {
    robot.log("Starting robust stacking task.");

    // Helper: Safely open gripper
    yield* robot.open();

    let attempts = 0;
    while (attempts < 3) {
        attempts++;
        robot.log(`Attempt ${attempts} to pick up blue_block.`);

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Cannot see blue_block.");
            // Move to a neutral viewing position if lost
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Move above block
        yield* robot.moveTo(block.x, block.y, block.z + 0.15);
        
        // Re-check block position precisely
        block = robot.see("blue_block");
        if (!block) continue;

        // Move down to grasp
        yield* robot.moveTo(block.x, block.y, block.z + 0.02);
        yield* robot.close();

        // Lift up
        yield* robot.moveTo(block.x, block.y, block.z + 0.20);

        // Verify if we actually caught the block (check tip height vs expected or check if block is near tip)
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        // If the block is close to the gripper tip, we successfully grasped it
        if (currentBlock && Math.abs(currentBlock.z - tip.z) < 0.10) {
            robot.log("Block successfully grasped.");
            break;
        } else {
            robot.log("Grasp failed, block slipped or missed.");
            yield* robot.open();
        }
    }

    // Now, repeatedly track the cup dynamically because it might move
    let placeAttempts = 0;
    while (placeAttempts < 5) {
        placeAttempts++;

        let cup = robot.see("red_cup");
        if (!cup) {
            robot.log("Cannot see red_cup, waiting/searching...");
            yield* robot.moveTo(0.4, 0, 0.25);
            continue;
        }

        robot.log(`Placing on cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);

        // Move high above the cup first
        yield* robot.moveTo(cup.x, cup.y, cup.z + 0.25);

        // Re-check cup position in case it moved while we were traveling
        let freshCup = robot.see("red_cup");
        if (!freshCup) continue;

        // Approach closely from above
        yield* robot.moveTo(freshCup.x, freshCup.y, freshCup.z + 0.14);

        // Release block onto the cup
        yield* robot.open();

        // Retract safely straight up
        yield* robot.moveTo(freshCup.x, freshCup.y, freshCup.z + 0.30);

        // Verification: Check if blue_block is now stacked on top of red_cup
        let finalCup = robot.see("red_cup");
        let finalBlock = robot.see("blue_block");

        if (finalCup && finalBlock) {
            // Check if block (x,y) is very close to cup (x,y) and block.z is higher than cup.z
            let dx = Math.abs(finalBlock.x - finalCup.x);
            let dy = Math.abs(finalBlock.y - finalCup.y);
            let dz = finalBlock.z - finalCup.z;

            if (dx < 0.05 && dy < 0.05 && dz > 0.08 && dz < 0.20) {
                robot.log("task complete");
                robot.done();
                return;
            } else {
                robot.log(`Stacking verification failed. dx:${dx}, dy:${dy}, dz:${dz}`);
            }
        }
        
        // If not stacked correctly, try to pick it up again if we still have it, or break out
        break;
    }

    robot.log("Task finished (with fallback check).");
    // Final check before calling done to ensure we don't false-positive
    let c = robot.see("red_cup");
    let b = robot.see("blue_block");
    if (c && b && Math.abs(b.x - c.x) < 0.06 && Math.abs(b.y - c.y) < 0.06 && b.z > c.z) {
        robot.log("task complete");
        robot.done();
    }
}
