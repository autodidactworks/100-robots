function* program(robot) {
    robot.log("Starting ultra-robust stacking program.");

    // Ensure gripper starts open
    yield* robot.open();

    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not find blue block or red cup.");
        return;
    }

    let hoverZ = 0.22;
    let graspZ = 0.022;

    // 1. Approach and grab the blue block safely
    robot.log("Moving above blue block.");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    robot.log("Lowering to blue block.");
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper.");
    yield* robot.close();

    // Lift block safely (slower/shorter initial move or direct check)
    robot.log("Lifting blue block.");
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // Verify we actually caught the block and it didn't slip
    block = robot.see("blue_block");
    let tip = robot.tip();
    if (!block || Math.hypot(block.x - tip.x, block.y - tip.y) > 0.06) {
        robot.log("Block slipped! Re-attempting grab.");
        yield* robot.open();
        block = robot.see("blue_block");
        if (!block) return;
        yield* robot.moveTo(block.x, block.y, hoverZ);
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);
    }

    // 2. Plan path to cup with slower/safer transit or checking slip during transit
    // If the block slips mid-transit, we need to detect it and recover.
    cup = robot.see("red_cup");
    if (!cup) return;

    if (vase) {
        let midX = (tip.x + cup.x) / 2;
        let midY = (tip.y + cup.y) / 2;
        if (Math.hypot(vase.x - midX, vase.y - midY) < 0.15) {
            let detourY = vase.y > 0 ? vase.y + 0.18 : vase.y - 0.18;
            robot.log("Detouring around glass vase.");
            yield* robot.moveTo(midX, detourY, hoverZ);
            
            // Check for slip after detour
            block = robot.see("blue_block");
            tip = robot.tip();
            if (!block || Math.hypot(block.x - tip.x, block.y - tip.y) > 0.08) {
                robot.log("Block lost during detour.");
                return;
            }
        }
    }

    // Move above the cup
    cup = robot.see("red_cup");
    robot.log("Moving above red cup.");
    yield* robot.moveTo(cup.x, cup.y, hoverZ);

    // Final check before lowering onto cup
    block = robot.see("blue_block");
    tip = robot.tip();
    if (!block || Math.hypot(block.x - tip.x, block.y - tip.y) > 0.08) {
        robot.log("Block lost before lowering. Aborting stack.");
        return;
    }

    // Lower and stack
    let stackZ = 0.145;
    robot.log("Lowering block onto red cup.");
    yield* robot.moveTo(cup.x, cup.y, stackZ);

    robot.log("Opening gripper.");
    yield* robot.open();

    robot.log("Retreating arm.");
    yield* robot.moveTo(cup.x, cup.y, hoverZ);

    // Verify task completion
    block = robot.see("blue_block");
    cup = robot.see("red_cup");
    
    if (block && cup) {
        let dist = Math.hypot(block.x - cup.x, block.y - cup.y);
        if (dist < 0.06 && block.z > 0.10) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Error: Stacking verification failed.");
}
