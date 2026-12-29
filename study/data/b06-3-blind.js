function* program(robot) {
    robot.log("Starting robust stacking task: Blue block onto red cup, avoiding glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Move to a safe initial observation height
    yield* robot.moveTo(0.4, 0.0, 0.35);

    let attempts = 0;
    while (attempts < 20) {
        attempts++;

        const block = robot.see("blue_block");
        const cup = robot.see("red_cup");
        const vase = robot.see("glass_vase");

        if (!block || !cup) {
            robot.log("Waiting to see blue block and red cup...");
            yield* robot.moveTo(0.4, 0.0, 0.35);
            continue;
        }

        robot.log(`Block: (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
        robot.log(`Cup: (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        if (vase) {
            robot.log(`Vase: (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)})`);
        }

        // --- COLLISION AVOIDANCE PLANNING ---
        // The vase is fragile and easily knocked over. We compute a safe Z-hop and XY waypoint.
        // Standard high clearance transit to avoid everything on the table:
        const transitZ = 0.30; 

        // Check if vase is near the direct line between block and cup
        let waypoints = [];
        
        // Always lift straight up first
        waypoints.push({ x: block.x, y: block.y, z: transitZ });

        if (vase) {
            // Line segment from block to cup
            // Check if vase is close to this segment (within 12cm)
            const dx = cup.x - block.x;
            const dy = cup.y - block.y;
            const len = Math.hypot(dx, dy);
            
            if (len > 0.01) {
                // Project vase onto line
                const t = ((vase.x - block.x) * dx + (vase.y - block.y) * dy) / (len * len);
                if (t >= 0 && t <= 1) {
                    const projX = block.x + t * dx;
                    const projY = block.y + t * dy;
                    const distToLine = Math.hypot(vase.x - projX, vase.y - projY);
                    
                    if (distToLine < 0.15) {
                        // Vase is blocking! Detour away from vase in Y direction
                        const detourY = (vase.y > 0) ? Math.min(block.y, cup.y) - 0.20 : Math.max(block.y, cup.y) + 0.20;
                        robot.log(`Vase obstruction detected! Detouring via Y = ${detourY.toFixed(2)}`);
                        waypoints.push({ x: (block.x + cup.x) / 2, y: detourY, z: transitZ });
                    }
                }
            }
        }

        // Add pre-placement waypoint above the cup
        waypoints.push({ x: cup.x, y: cup.y, z: transitZ });

        // --- EXECUTION ---

        // 1. Approach above the blue block
        yield* robot.moveTo(block.x, block.y, transitZ);

        // 2. Descend precisely onto the block
        // Block is 4.4cm cube. Center is at block.z (approx 0.022). 
        // Grasp accurately around the middle of the cube (z = block.z + 0.005)
        const graspZ = Math.max(block.z + 0.005, 0.022);
        yield* robot.moveTo(block.x, block.y, graspZ);

        // 3. Close gripper securely
        yield* robot.close();

        // 4. Lift vertically to clear table items
        yield* robot.moveTo(block.x, block.y, transitZ);

        // 5. Traverse computed safe waypoints
        for (let wp of waypoints) {
            yield* robot.moveTo(wp.x, wp.y, wp.z);
        }

        // 6. Approach top of the red cup safely
        // Cup is 10cm tall (z ~ 0.10). Block is 4.4cm. 
        // Target drop height: cup top (0.10) + half block (0.022) + small safety clearance (~0.01) = ~0.132
        const placeZ = 0.135;
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // 7. Open gripper to release block onto the cup
        yield* robot.open();

        // 8. Retract safely straight up to avoid disturbing the stacked block/cup
        yield* robot.moveTo(cup.x, cup.y, transitZ);

        robot.log("task complete");
        robot.done();
        return;
    }

    robot.log("Failed to complete task within max attempts.");
}
