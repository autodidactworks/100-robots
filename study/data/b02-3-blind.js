function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup without hitting glass vase.");

    // Helper: Safely move with boundary clamping to avoid crashing into the table or weird states
    function* safeMove(x, y, z) {
        if (z < 0.02) z = 0.02; // Never drive into the table
        // Clamp reach workspace defensively (max reach roughly 0.7m)
        let r = Math.sqrt(x * x + y * y);
        if (r > 0.65) {
            x = (x / r) * 0.65;
            y = (y / r) * 0.65;
        }
        yield* robot.moveTo(x, y, z);
    }

    // Helper: Safely approach, grasp, and lift an object
    function* pickUp(objectName) {
        let pos = robot.see(objectName);
        if (!pos) {
            robot.log("Cannot find " + objectName);
            return false;
        }

        robot.log("Picking up " + objectName + " at " + JSON.stringify(pos));

        // 1. Open gripper fully
        yield* robot.open();

        // 2. Approach from high above to avoid sideways collision with other objects
        yield* safeMove(pos.x, pos.y, 0.25);

        // 3. Move down to grasp height. 
        // Blue block is a 4.4cm cube, so center is z = pos.z. Grasp slightly above table.
        let graspZ = Math.max(pos.z, 0.022); 
        yield* safeMove(pos.x, pos.y, graspZ);

        // 4. Close gripper
        yield* robot.close();

        // 5. Lift straight up securely to clearance height
        yield* safeMove(pos.x, pos.y, 0.25);

        return true;
    }

    // Initial perception check
    let cupPos = robot.see("red_cup");
    let blockPos = robot.see("blue_block");
    let vasePos = robot.see("glass_vase");

    if (!cupPos || !blockPos) {
        robot.log("Critical objects missing at start (cup or block).");
        return;
    }

    // Execute pick up of the blue block
    let picked = yield* pickUp("blue_block");
    if (!picked) {
        robot.log("Failed to pick up blue block.");
        return;
    }

    // Re-scan environment to get freshest positions (objects might have shifted slightly or be more visible now)
    cupPos = robot.see("red_cup");
    vasePos = robot.see("glass_vase");

    if (!cupPos) {
        robot.log("Lost track of red cup!");
        // Fallback: try last known or search near origin if needed, but fail gracefully
        return;
    }

    robot.log("Red cup current position: " + JSON.stringify(cupPos));
    if (vasePos) {
        robot.log("Glass vase position: " + JSON.stringify(vasePos));
    }

    // --- VASE COLLISION AVOIDANCE ---
    // The vase is 14 cm tall. Our transit height must be well above 0.14m (e.g., 0.28m).
    let transitZ = 0.28;

    // Check if vase lies near the direct path between current arm tip and the red cup.
    let tip = robot.tip();
    if (vasePos) {
        // Compute bounding box / distance check along the XY plane segment
        // Simple heuristic: if the vase is close to the line connecting current pos and cup pos
        let dx = cupPos.x - tip.x;
        let dy = cupPos.y - tip.y;
        let len = Math.sqrt(dx * dx + dy * dy);
        
        if (len > 0.01) {
            let ndx = dx / len;
            let ndy = dy / len;
            // Vector from tip to vase
            let vx = vasePos.x - tip.x;
            let vy = vasePos.y - tip.y;
            // Project vase onto line
            let proj = vx * ndx + vy * ndy;
            
            if (proj > 0 && proj < len) {
                // Find perpendicular distance from vase to the path line
                let perpX = vx - proj * ndx;
                let perpY = vy - proj * ndy;
                let perpDist = Math.sqrt(perpX * perpX + perpY * perpY);

                // If vase is within 15cm of our path, detour around it in Y
                if (perpDist < 0.15) {
                    robot.log("Glass vase is blocking direct path! Detouring...");
                    // Choose detour side based on vase's Y relative to path midpoint
                    let detourY = vasePos.y > 0 ? vasePos.y + 0.18 : vasePos.y - 0.18;
                    // Ensure detour stays within table bounds
                    yield* safeMove((tip.x + cupPos.x) / 2, detourY, transitZ);
                }
            }
        }
    }

    // Move safely high above the cup first
    yield* safeMove(cupPos.x, cupPos.y, transitZ);

    // Calculate precise stacking position:
    // Cup is ~10 cm tall (cupPos.z + 0.10). Block is 4.4 cm tall (half is 0.022).
    // Place slightly above the top of the cup to ensure a clean release without smashing down.
    let placeZ = cupPos.z + 0.10 + 0.03; 

    robot.log("Lowering block onto red cup...");
    yield* safeMove(cupPos.x, cupPos.y, placeZ);

    // Release block
    yield* robot.open();

    // Retract straight up safely before finishing
    yield* safeMove(cupPos.x, cupPos.y, transitZ);

    robot.log("task complete");
    robot.done();
}
