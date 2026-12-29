function* program(robot) {
    robot.log("Starting highly robust task: Stack blue block on red cup.");

    // Ensure gripper starts open
    yield* robot.open();

    // Helper function to scan objects
    function scan() {
        return {
            block: robot.see("blue_block"),
            cup: robot.see("red_cup"),
            vase: robot.see("glass_vase")
        };
    }

    // Stabilize perception
    for (let i = 0; i < 3; i++) {
        yield* robot.moveTo(0.4, 0, 0.3);
    }

    let env = scan();
    if (!env.block || !env.cup) {
        robot.log("Error: Missing blue_block or red_cup at start.");
        return;
    }

    const hoverHeight = 0.15;
    const graspHeight = 0.022; // Half of 4.4cm cube

    // Loop to handle potential slips or dropped blocks (up to 3 attempts)
    let success = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
        robot.log(`Pickup attempt ${attempt}...`);
        
        env = scan();
        if (!env.block) break;

        // Move above block
        yield* robot.moveTo(env.block.x, env.block.y, env.block.z + hoverHeight);
        
        // Descend
        yield* robot.moveTo(env.block.x, env.block.y, graspHeight);
        
        // Close grip
        yield* robot.close();
        
        // Lift slightly
        yield* robot.moveTo(env.block.x, env.block.y, env.block.z + hoverHeight + 0.05);

        // Check if we actually successfully grasped the block by seeing if it's close to the fingertips
        let currentBlock = robot.see("blue_block");
        let tip = robot.tip();
        if (currentBlock && Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) < 0.05 && currentBlock.z > 0.05) {
            robot.log("Block successfully grasped!");
            success = true;
            break;
        } else {
            robot.log("Block slipped or wasn't grasped. Reopening and retrying...");
            yield* robot.open();
            yield* robot.moveTo(0.4, 0, 0.3); // Reset position
        }
    }

    if (!success) {
        robot.log("Failed to grasp block after multiple attempts.");
        return;
    }

    // Now transport the block to the cup. Move slowly / carefully to prevent slipping during transit.
    // Re-locate cup dynamically in case it was moved by someone/environment.
    env = scan();
    if (!env.cup) {
        robot.log("Error: Lost red_cup during operation.");
        return;
    }

    robot.log(`Target cup position: (${env.cup.x.toFixed(2)}, ${env.cup.y.toFixed(2)}, ${env.cup.z.toFixed(2)})`);

    const cupTopZ = env.cup.z + 0.10 + 0.044; // Cup height + block half-height

    // Move high above via a safe path
    let tip = robot.tip();
    const midX = (tip.x + env.cup.x) / 2;
    const midY = (tip.y + env.cup.y) / 2;
    
    yield* robot.moveTo(midX, midY, 0.35);

    // Re-check cup position right before final placement (in case someone is actively moving it)
    let finalEnv = scan();
    let targetCup = finalEnv.cup || env.cup;
    const finalCupTopZ = targetCup.z + 0.10 + 0.044;

    yield* robot.moveTo(targetCup.x, targetCup.y, finalCupTopZ + 0.12);
    yield* robot.moveTo(targetCup.x, targetCup.y, finalCupTopZ);

    // Release block
    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    yield* robot.moveTo(targetCup.x, targetCup.y, finalCupTopZ + 0.15);
    yield* robot.moveTo(0.40, 0, 0.30);

    // Verify success using vision
    let verificationEnv = scan();
    if (verificationEnv.block && verificationEnv.cup) {
        const dx = verificationEnv.block.x - verificationEnv.cup.x;
        const dy = verificationEnv.block.y - verificationEnv.cup.y;
        const dz = verificationEnv.block.z - verificationEnv.cup.z;
        const horizontalDist = Math.hypot(dx, dy);

        robot.log(`Verification - Horizontal offset: ${horizontalDist.toFixed(3)}, Block Z: ${verificationEnv.block.z.toFixed(3)}, Cup Z: ${verificationEnv.cup.z.toFixed(3)}`);

        if (horizontalDist < 0.06 && dz > 0.08) {
            robot.log("task complete");
            robot.done();
            return;
        }
    }

    robot.log("Verification failed: Block is not correctly stacked on the cup.");
}
