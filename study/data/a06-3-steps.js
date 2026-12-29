function* program(robot) {
    const LIFT_Z = 0.20;
    const GRIP_Z = 0.02;
    const PLACE_Z = 0.10 + 0.044; // Cup height + block height

    const getDist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

    // Navigate to point while avoiding the vase
    const safeMove = function* (x, y, z) {
        const vase = robot.see("glass_vase");
        // If target is too close to vase, arc around it
        if (getDist({x, y}, vase) < 0.15) {
            yield* robot.moveTo(x + 0.15, y + 0.15, z);
        }
        yield* robot.moveTo(x, y, z);
    };

    while (true) {
        yield* robot.open();
        let b = robot.see("blue_block");
        
        // Pick up
        yield* safeMove(b.x, b.y, LIFT_Z);
        yield* robot.moveTo(b.x, b.y, GRIP_Z);
        yield* robot.close();
        yield* robot.moveTo(b.x, b.y, LIFT_Z);

        // Verify holding
        let tip = robot.tip();
        b = robot.see("blue_block");
        if (getDist(tip, b) > 0.05) continue; // Retry if dropped

        // Move to cup
        let c = robot.see("red_cup");
        yield* safeMove(c.x, c.y, LIFT_Z);
        
        // Final placement
        c = robot.see("red_cup");
        yield* robot.moveTo(c.x, c.y, PLACE_Z + 0.05);
        yield* robot.moveTo(c.x, c.y, PLACE_Z);
        yield* robot.open();
        yield* robot.moveTo(c.x, c.y, LIFT_Z);

        // Final Verification
        b = robot.see("blue_block");
        c = robot.see("red_cup");
        if (getDist(b, c) < 0.06) {
            robot.log("task complete");
            robot.done();
            return;
        }
        // If not successful, loop and try again
    }
}
