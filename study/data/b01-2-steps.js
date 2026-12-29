function* program(robot) {
    robot.log("Starting robust task: Stack blue block on red cup.");

    // Ensure gripper starts open
    yield* robot.open();

    // Helper function to safely re-scan objects
    function scan() {
        return {
            block: robot.see("blue_block"),
            cup: robot.see("red_cup"),
            vase: robot.see("glass_vase")
        };
    }

    // Wait a moment for perception to stabilize
    for (let i = 0; i < 3; i++) {
        yield* robot.moveTo(0.4, 0, 0.3);
    }

    let env = scan();
    if (!env.block || !env.cup) {
        robot.log("Error: Missing blue_block or red_cup at start.");
        return;
    }

    // 1. PICK UP THE BLUE BLOCK
    const hoverHeight = 0.15;
    const graspHeight = 0.022; // Half of 4.4cm cube

    robot.log("Moving above blue block...");
    yield* robot.moveTo(env.block.x, env.block.y, env.block.z + hoverHeight);

    robot.log("Descending to block...");
    yield* robot.moveTo(env.block.x, env.block.y, graspHeight);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Lift block up
    robot.log("Lifting block...");
    yield* robot.moveTo(env.block.x, env.block.y, env.block.z + hoverHeight + 0.05);

    // 2. DYNAMICALLY TRACK THE CUP (The cup can move, so re-read its position right before placing)
    env = scan();
    if (!env.cup) {
        robot.log("Error: Lost red_cup during operation.");
        return;
    }

    robot.log(`Current cup position: (${env.cup.x.toFixed(2)}, ${env.cup.y.toFixed(2)}, ${env.cup.z.toFixed(2)})`);

    // Cup is 10 cm tall (z = 0.10) plus block half-height (0.022) = stack target z
    const cupTopZ = env.cup.z + 0.10 + 0.044;

    // Move via an intermediate high waypoint to avoid knocking over anything on the table
    const tip = robot.tip();
    const midX = (tip.x + env.cup.x) / 2;
    const midY = (tip.y + env.cup.y) / 2;
    
    robot.log("Moving to intermediate waypoint...");
    yield* robot.moveTo(midX, midY, 0.35);

    robot.log("Aligning over updated cup position...");
    yield* robot.moveTo(env.cup.x, env.cup.y, cupTopZ + 0.12);

    // Lower onto the cup
    robot.log("Placing block on cup...");
    yield* robot.moveTo(env.cup.x, env.cup.y, cupTopZ);

    // Release block
    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    robot.log("Retracting arm...");
    yield* robot.moveTo(env.cup.x, env.cup.y, cupTopZ + 0.15);
    yield* robot.moveTo(0.40, 0, 0.30);

    // 3. VERIFY SUCCESS USING VISION (Do not blindly call done)
    env = scan();
    if (env.block && env.cup) {
        const dx = env.block.x - env.cup.x;
        const dy = env.block.y - env.cup.y;
        const dz = env.block.z - env.cup.z;
        const horizontalDist = Math.hypot(dx, dy);

        robot.log(`Verification - Horizontal offset: ${horizontalDist.toFixed(3)}, Block Z: ${env.block.z.toFixed(3)}, Cup Z: ${env.cup.z.toFixed(3)}`);

        // Check if block is roughly centered above the cup and sitting high up (on top of the cup)
        if (horizontalDist < 0.05 && dz > 0.08) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: Block is not correctly stacked on the cup.");
}
