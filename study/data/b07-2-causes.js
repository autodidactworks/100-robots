function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // The block is a 4.4 cm cube, so its center is at z = 0.022.
    // The previous graspZ was 0.05, which is 2.8 cm above the block's center (3.3 cm above table).
    // To grasp properly, the fingertips should be at or very close to the center of the block (z = 0.022).
    const graspZ = 0.025; 
    const hoverZ = 0.15;

    // Helper to check if we actually holding the block (or anything)
    // Since we don't have a direct sensor for holding, let's verify block position after closing,
    // or simply make sure our grasp Z is correct. 
    // Wait, the failure was: "The fingers closed ... 3.3 cm above its centre". 
    // Because block center is at z = 0.022, closing at z = 0.05 meant fingers were completely above the block!

    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue_block or red_cup.");
        return;
    }

    robot.log(`Block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)})`);
    robot.log(`Cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
    if (vase) {
        robot.log(`Vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}) - avoiding!`);
    }

    // 1. Move above the blue block
    yield* robot.moveTo(block.x, block.y, hoverZ);
    
    // Refresh block position in case of slight discrepancies, then lower to exact center height
    block = robot.see("blue_block") || block;
    yield* robot.moveTo(block.x, block.y, graspZ);
    
    yield* robot.close();
    
    // Lift block safely
    yield* robot.moveTo(block.x, block.y, hoverZ + 0.05);

    // Re-locate cup in case it moved or to get fresh coordinates
    cup = robot.see("red_cup");
    if (!cup) {
        cup = { x: 0.4, y: 0.0 }; // fallback
    }

    // Red cup is 10 cm tall (top is at z = 0.10). Block is 4.4 cm tall.
    // To stack it cleanly on top of the cup, the bottom of the block needs to be at z = 0.10.
    // Since moveTo controls the point between the fingertips (which is at the middle of the block when grasped),
    // the target fingertip Z should be cup_top (0.10) + half_block_height (0.022) = 0.122.
    const stackZ = 0.13; 
    const safeTransitZ = 0.22; // High enough to clear cup and vase

    // Move high above cup to avoid obstacles
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    // Lower onto the cup
    yield* robot.moveTo(cup.x, cup.y, stackZ);
    
    // Release block
    yield* robot.open();

    // Retreat upward safely
    yield* robot.moveTo(cup.x, cup.y, safeTransitZ);

    robot.log("task complete");
    robot.done();
}
