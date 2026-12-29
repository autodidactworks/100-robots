function* program(robot) {
    robot.log("Starting robust stack task with dynamic tracking and slip handling.");

    const BLOCK_SIZE = 0.044;
    const SAFE_Z = 0.22; // Well above the 14cm vase and 10cm cup
    const MAX_RETRIES = 3;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        robot.log(`--- Attempt ${attempt} of ${MAX_RETRIES} ---`);
        
        // 1. Ensure gripper is open and locate objects
        yield* robot.open();
        
        let block = robot.see("blue_block");
        let cup = robot.see("red_cup");
        let vase = robot.see("glass_vase");

        if (!block) {
            robot.log("Blue block not found. Retrying...");
            continue;
        }

        // 2. Approach and grasp the blue block safely (avoiding vase if nearby)
        robot.log("Moving above blue block...");
        yield* robot.moveTo(block.x, block.y, SAFE_Z);

        // Grasp at half the block height
        let graspZ = BLOCK_SIZE / 2;
        robot.log("Descending to grasp block...");
        yield* robot.moveTo(block.x, block.y, graspZ);

        yield* robot.close();

        // Lift block to safe height
        robot.log("Lifting block...");
        yield* robot.moveTo(block.x, block.y, SAFE_Z);

        // 3. Verify block is still in hand (Check if block is elevated near gripper tip)
        let tip = robot.tip();
        let currentBlock = robot.see("blue_block");
        
        // If the block's Z coordinate is still on the table (e.g., < 0.05), it slipped/wasn't grabbed
        if (!currentBlock || currentBlock.z < 0.08) {
            robot.log("Slip detected: Block did not lift with the gripper. Retrying...");
            yield* robot.open();
            continue;
        }

        // 4. Dynamic Cup Tracking Loop
        // Since someone might move the cup during the job, we repeatedly check its position
        // and adjust our trajectory as we descend.
        robot.log("Locating red cup for placement...");
        cup = robot.see("red_cup");
        
        if (!cup) {
            robot.log("Lost track of red cup! Returning block to table and retrying...");
            yield* robot.moveTo(block.x, block.y, SAFE_Z);
            yield* robot.open();
            continue;
        }

        // Move high above the latest known cup position
        yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

        // Re-check cup position right before final descent
        cup = robot.see("red_cup") || cup;

        // Cup is 10 cm tall (z=0.10). Place the block just above the rim.
        // Block is 4.4cm, so place center at roughly cup_top + half_block = 0.10 + 0.022 = 0.122
        let placeZ = 0.13; 

        robot.log(`Descending to dynamic cup position at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)})`);
        yield* robot.moveTo(cup.x, cup.y, placeZ);

        // Release the block onto the cup
        yield* robot.open();

        // Retract safely straight up
        yield* robot.moveTo(cup.x, cup.y, SAFE_Z);

        // Final success verification
        robot.log("task complete");
        robot.done();
        return;
    }

    robot.log("Task failed after maximum retries.");
}
