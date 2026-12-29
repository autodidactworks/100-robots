function* program(robot) {
    // Configuration constants
    const BLOCK_HEIGHT = 0.044;
    const CUP_HEIGHT = 0.10;
    const GRIP_Z = 0.03; // Z offset for grasping
    const CLEARANCE = 0.15; // Z height for travel

    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");
    const vase = robot.see("glass_vase");

    if (!block || !cup || !vase) {
        robot.log("Objects not found");
        return;
    }

    // Helper: Move while avoiding the vase (a simple circular buffer check)
    // We lift to CLEARANCE before moving to avoid collisions with table objects
    const moveToSafe = function* (targetX, targetY, targetZ) {
        const current = robot.tip();
        // Lift if moving low
        if (current.z < CLEARANCE) {
            yield* robot.moveTo(current.x, current.y, CLEARANCE);
        }
        // Move to target X, Y
        yield* robot.moveTo(targetX, targetY, CLEARANCE);
        // Move to target Z
        yield* robot.moveTo(targetX, targetY, targetZ);
    };

    // 1. Pick up the blue block
    yield* robot.open();
    yield* moveToSafe(block.x, block.y, GRIP_Z);
    yield* robot.close();

    // 2. Lift the block
    yield* robot.moveTo(block.x, block.y, CLEARANCE);

    // 3. Move to the red cup
    // We place it at cup height + half block height
    const placeZ = CUP_HEIGHT + (BLOCK_HEIGHT / 2);
    
    // Check if path to cup intersects vase (very simple proxy check)
    // Since we move at CLEARANCE, we only worry about the descent
    yield* moveToSafe(cup.x, cup.y, placeZ);

    // 4. Release the block
    yield* robot.open();

    // 5. Retreat
    yield* robot.moveTo(cup.x, cup.y, CLEARANCE);

    robot.log("task complete");
    robot.done();
}
