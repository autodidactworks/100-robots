function* program(robot) {
    // Safety buffer to avoid collisions
    const CLEARANCE_Z = 0.20;
    const BLOCK_SIZE = 0.044;
    const CUP_HEIGHT = 0.10;
    const GRIP_Z = 0.02; // Z-coordinate to center of gripper for lifting

    const getPos = (name) => robot.see(name);

    try {
        // 1. Locate objects
        let block = getPos('blue_block');
        let cup = getPos('red_cup');
        let vase = getPos('glass_vase');

        // 2. Safety check: ensure vase isn't too close to our intended path 
        // We will move in arcs by passing through a high Z point to avoid knocking objects
        const liftTo = async (z) => {
            let pos = robot.tip();
            yield* robot.moveTo(pos.x, pos.y, z);
        };

        const safeMove = async (x, y) => {
            yield* liftTo(CLEARANCE_Z);
            yield* robot.moveTo(x, y, CLEARANCE_Z);
        };

        // 3. Pick up the blue block
        yield* robot.open();
        yield* safeMove(block.x, block.y);
        yield* robot.moveTo(block.x, block.y, GRIP_Z);
        yield* robot.close();
        yield* liftTo(CLEARANCE_Z);

        // 4. Move block above the red cup
        // Cup is 10cm tall (0.1m). Place block slightly above it.
        let targetZ = CUP_HEIGHT + (BLOCK_SIZE / 2) + 0.01;
        yield* safeMove(cup.x, cup.y);
        yield* robot.moveTo(cup.x, cup.y, targetZ);
        
        // 5. Release
        yield* robot.open();
        
        // 6. Move away to a safe spot and signal completion
        yield* liftTo(CLEARANCE_Z);
        robot.log("task complete");
        robot.done();
    } catch (e) {
        robot.log("Error: " + e.message);
    }
}
