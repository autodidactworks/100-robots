function* program(robot) {
    robot.log("Starting robust stacking task, avoiding glass vase.");

    // Helper function to check if the block is successfully stacked on the cup
    function isStacked() {
        let cup = robot.see("red_cup");
        let block = robot.see("blue_block");
        if (!cup || !block) return false;
        
        let dx = Math.abs(block.x - cup.x);
        let dy = Math.abs(block.y - cup.y);
        let dz = block.z - cup.z;
        
        // Cup is 10cm tall (0.1m). Block is 4.4cm. Stacked means block x/y near cup x/y, 
        // and block z roughly cup.z + cup_height (0.1) or higher.
        return (dx < 0.05 && dy < 0.05 && dz > 0.08 && dz < 0.22);
    }

    // Main loop to handle slipping, moving cup, etc.
    let maxTries = 5;
    for (let attempt = 0; attempt < maxTries; attempt++) {
        if (isStacked()) {
            break;
        }

        robot.log(`Attempt ${attempt + 1}: Picking up blue block.`);
        yield* robot.open();

        let block = robot.see("blue_block");
        if (!block) {
            robot.log("Cannot see blue_block.");
            yield* robot.moveTo(0.4, 0, 0.3);
            continue;
        }

        // Move safely above the block
        yield* robot.moveTo(block.x, block.y, block.z + 0.15);

        // Re-read position for accuracy
        block = robot.see("blue_block");
        if (!block) continue;

        // Move down to grasp (block height is 4.4cm, center is at z + 0.022)
        yield* robot.moveTo(block.x, block.y, block.z + 0.02);
        yield* robot.close();

        // Lift up
        yield* robot.moveTo(block.x, block.y, block.z + 0.20);

        // Verify if we actually hold the block (tip should be close to block, or block moves with tip)
        let tip = robot.tip();
        block = robot.see("blue_block");
        if (!block || Math.abs(block.z - tip.z) > 0.12) {
            robot.log("Block slipped or not grasped, retrying...");
            yield* robot.open();
            continue;
        }

        robot.log("Block secured. Locating cup and avoiding vase.");

        // Check positions of cup and vase
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!cup) {
            robot.log("Cannot see red_cup.");
            yield* robot.open();
            continue;
        }

        // Safety waypoints to avoid knocking over the glass vase
        // Vase radius + block/arm clearance: keep a wide berth around vase (e.g. y-offset or higher z)
        let intermediateZ = 0.25; // Safe height to clear both cup and vase
        
        if (vase) {
            // If vase is between current position and cup, route around it
            let midY = (tip.y + cup.y) / 2;
            if (Math.abs(vase.y - midY) < 0.15 && Math.abs(vase.x - 0.4) < 0.2) {
                let safeY = vase.y > 0 ? vase.y + 0.18 : vase.y - 0.18;
                robot.log(`Routing around vase at y=${vase.y.toFixed(2)} via safe y=${safeY.toFixed(2)}`);
                yield* robot.moveTo(cup.x, safeY, intermediateZ);
            }
        }

        // Continuously update cup position in case someone moves it during transit
        cup = robot.see("red_cup") || cup;

        // Move above the cup
        yield* robot.moveTo(cup.x, cup.y, cup.z + 0.22);

        // Re-check cup position right before placing
        cup = robot.see("red_cup") || cup;

        // Lower onto the cup (Cup top is around cup.z + 0.05, block center should be around cup.z + 0.05 + 0.022)
        let placeZ = cup.z + 0.10;
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Release
        yield* robot.open();

        // Retract straight up safely
        yield* robot.moveTo(cup.x, cup.y, placeZ + 0.15);

        // Brief pause to let physics settle, then check stack
        if (isStacked()) {
            break;
        } else {
            robot.log("Placement check failed, retrying...");
        }
    }

    // Final strict verification before completion
    if (isStacked()) {
        robot.log("task complete");
        robot.done();
    } else {
        robot.log("Task failed to stack successfully within time/attempts.");
    }
}
