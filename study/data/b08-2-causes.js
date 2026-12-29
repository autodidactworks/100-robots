function* program(robot) {
    robot.log("Starting robust stacking task.");

    yield* robot.open();

    // 1. Initial observation
    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue block or red cup.");
        return;
    }

    // 2. Pick up the blue block
    let hoverZ = 0.18;
    let graspZ = 0.03;

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, hoverZ);
    yield* robot.moveTo(block.x, block.y, graspZ);

    robot.log("Closing gripper...");
    yield* robot.close();

    // Verify we actually caught the block (check tip Z vs block or just standard lift)
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // 3. Re-check positions dynamically to account for moving cup or shifting objects
    cup = robot.see("red_cup") || cup;
    let currentTip = robot.tip();

    // Transit at a safe high altitude to avoid knocking things over
    let transitZ = 0.30;
    robot.log("Moving to transit height...");
    yield* robot.moveTo(currentTip.x, currentTip.y, transitZ);
    
    // Move above cup location
    robot.log("Moving above current cup position...");
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // Re-check cup one last time right before descending to ensure it hasn't moved
    let finalCup = robot.see("red_cup");
    if (finalCup) {
        cup = finalCup;
    }

    robot.log("Descending to stack...");
    // Cup top is ~0.10, block half height is 0.022. Target z = 0.125
    yield* robot.moveTo(cup.x, cup.y, 0.125);

    robot.log("Releasing block...");
    yield* robot.open();

    // Retract safely
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    robot.log("task complete");
    robot.done();
}
