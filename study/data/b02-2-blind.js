function* program(robot) {
    robot.log("Starting improved task: Stack blue block on red cup without hitting glass vase.");

    // Helper: Safely open gripper and move to a destination
    function* safeMove(x, y, z) {
        // Ensure we don't go below table level
        if (z < 0.02) z = 0.02;
        yield* robot.moveTo(x, y, z);
    }

    // Helper function to pick up an object with clearance checks
    function* pickUp(objectName) {
        let pos = robot.see(objectName);
        if (!pos) {
            robot.log("Cannot find " + objectName);
            return false;
        }

        robot.log("Picking up " + objectName + " at " + JSON.stringify(pos));

        // Open gripper fully
        yield* robot.open();

        // Approach from above to avoid sideways collisions
        yield* safeMove(pos.x, pos.y, pos.z + 0.20);

        // Move down to grasp position (accounting for block size ~4.4cm cube)
        let graspZ = pos.z + 0.022; 
        yield* safeMove(pos.x, pos.y, graspZ);

        // Close gripper to grab
        yield* robot.close();

        // Lift straight up securely
        yield* safeMove(pos.x, pos.y, pos.z + 0.22);

        return true;
    }

    // Scan environment
    let cupPos = robot.see("red_cup");
    let vasePos = robot.see("glass_vase");
    let blockPos = robot.see("blue_block");

    if (!cupPos || !blockPos) {
        robot.log("Critical objects missing (cup or block).");
        return;
    }

    // Pick up the blue block
    let picked = yield* pickUp("blue_block");
    if (!picked) {
        robot.log("Failed to pick up blue block.");
        return;
    }

    // Re-scan cup and vase positions to ensure accuracy after lifting
    cupPos = robot.see("red_cup");
    vasePos = robot.see("glass_vase");

    if (!cupPos) {
        robot.log("Lost track of red cup!");
        return;
    }

    robot.log("Red cup located at: " + JSON.stringify(cupPos));
    if (vasePos) {
        robot.log("Glass vase located at: " + JSON.stringify(vasePos));
    }

    // Calculate safe transit path avoiding the glass vase
    // Cup is at cupPos.x, cupPos.y. Cup height is ~0.10m. Block height is 0.044m.
    let hoverZ = 0.25; // High clearance to clear vase (14cm tall) and cup
    let targetZ = cupPos.z + 0.10 + 0.044; // Just above the cup top

    // Check if the vase is dangerously close to the straight-line path between current tip and cup
    let tip = robot.tip();
    if (vasePos) {
        // Simple bounding check: if vase is between start (or current tip) and target cup in Y, arc around it in X or Y
        let midY = (tip.y + cupPos.y) / 2;
        let distToVaseY = Math.abs(vasePos.y - midY);
        let distToVaseX = Math.abs(vasePos.x - (tip.x + cupPos.x) / 2);

        if (distToVaseY < 0.12 && distToVaseX < 0.12) {
            robot.log("Vase is near path! Routing around it safely.");
            // Route via a safe intermediate waypoint away from the vase
            let safeY = vasePos.y > 0 ? vasePos.y + 0.20 : vasePos.y - 0.20;
            yield* safeMove(cupPos.x, safeY, hoverZ);
        }
    }

    // Move high above the cup first
    yield* safeMove(cupPos.x, cupPos.y, hoverZ);

    // Lower precisely onto the red cup
    robot.log("Lowering block onto the red cup...");
    yield* safeMove(cupPos.x, cupPos.y, targetZ);

    // Release the block
    yield* robot.open();

    // Retract safely straight up to avoid knocking it over on exit
    yield* safeMove(cupPos.x, cupPos.y, hoverZ);

    robot.log("task complete");
    robot.done();
}
