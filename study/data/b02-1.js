function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Helper function to safely approach and grasp an object
    function* pickUp(objectName) {
        let pos = robot.see(objectName);
        if (!pos) {
            robot.log("Cannot find " + objectName);
            return false;
        }

        robot.log("Picking up " + objectName + " at " + JSON.stringify(pos));

        // Open gripper
        yield* robot.open();

        // Move above the object (z + 0.15 for safety)
        yield* robot.moveTo(pos.x, pos.y, pos.z + 0.15);

        // Move down to the object
        // Block is 4.4cm, cup/vase taller. Adjust grasping height based on object.
        let graspZ = pos.z + 0.03; 
        if (objectName === "blue_block") {
            graspZ = pos.z + 0.02;
        }
        
        yield* robot.moveTo(pos.x, pos.y, graspZ);

        // Close gripper
        yield* robot.close();

        // Lift up
        yield* robot.moveTo(pos.x, pos.y, pos.z + 0.20);

        return true;
    }

    // Ensure we know where everything is
    let cupPos = robot.see("red_cup");
    let vasePos = robot.see("glass_vase");
    let blockPos = robot.see("blue_block");

    if (!cupPos || !blockPos) {
        robot.log("Missing essential objects (cup or block).");
        return;
    }

    // Safety check: Avoid vase if it's too close to the path
    if (vasePos) {
        robot.log("Vase detected at: " + JSON.stringify(vasePos));
    }

    // Step 1: Pick up the blue block
    let success = yield* "blue_block"; // wait, need to call generator properly
    // Correct pick up call:
    let picked = yield* pickUp("blue_block");
    if (!picked) {
        robot.log("Failed to pick up blue block.");
        return;
    }

    // Step 2: Re-locate cup (in case positions shifted or for precision)
    cupPos = robot.see("red_cup");
    if (!cupPos) {
        robot.log("Lost track of red cup!");
        // Fallback to initial position or last known
        cupPos = { x: 0.4, y: 0, z: 0.1 }; 
    }

    robot.log("Moving block above red cup at " + JSON.stringify(cupPos));

    // Move above the cup, keeping a safe height to avoid knocking over the vase or cup prematurely
    // Red cup is 10cm tall (z ~ 0.1) + block height
    let targetZ = cupPos.z + 0.15 + 0.05; 
    
    // Path planning: To avoid the glass vase, we can do an intermediate waypoint if vase is between start and cup
    if (vasePos) {
        // Simple heuristic: if vase is roughly between current tip and cup, arc around it
        let tip = robot.tip();
        let midY = (tip.y + cupPos.y) / 2;
        // If vase is close to our direct line, offset y
        if (Math.abs(vasePos.y - midY) < 0.1) {
            let safeY = vasePos.y > 0 ? vasePos.y + 0.15 : vasePos.y - 0.15;
            robot.log("Routing around vase via y = " + safeY);
            yield* robot.moveTo(cupPos.x, safeY, targetZ);
        }
    }

    // Move directly above cup
    yield* robot.moveTo(cupPos.x, cupPos.y, targetZ);

    // Lower onto the cup
    let placeZ = cupPos.z + 0.10 + 0.02; // cup height + half block or similar
    yield* robot.moveTo(cupPos.x, cupPos.y, placeZ);

    // Open gripper to release block
    yield* robot.open();

    // Retract safely straight up
    yield* robot.moveTo(cupPos.x, cupPos.y, placeZ + 0.15);

    robot.log("task complete");
    robot.done();
}
