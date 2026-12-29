function* program(robot) {
    robot.log("Starting robust stacking task with slip/loss checks.");

    yield* robot.open();

    let block = robot.see("blue_block");
    let cup = robot.see("red_cup");
    let vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Missing blue block or red cup.");
        return;
    }

    let hoverZ = 0.18;
    let graspZ = 0.03;

    // 1. Pick up block
    yield* robot.moveTo(block.x, block.y, hoverZ);
    yield* robot.moveTo(block.x, block.y, graspZ);
    yield* robot.close();
    yield* robot.moveTo(block.x, block.y, hoverZ);

    // Verify block is still held (check if blue_block is close to tip)
    let currentBlock = robot.see("blue_block");
    let tip = robot.tip();
    if (!currentBlock || Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) > 0.05 || currentBlock.z < 0.08) {
        robot.log("Block lost or not grasped! Re-attempting grasp...");
        yield* robot.open();
        block = robot.see("blue_block") || block;
        yield* robot.moveTo(block.x, block.y, graspZ);
        yield* robot.close();
        yield* robot.moveTo(block.x, block.y, hoverZ);
    }

    // 2. Transit safely high
    let transitZ = 0.30;
    yield* robot.moveTo(tip.x, tip.y, transitZ);

    // 3. Move near cup location, updating dynamically
    cup = robot.see("red_cup") || cup;
    yield* robot.moveTo(cup.x, cup.y, transitZ);

    // Verify again before final descent that we actually still have the block
    currentBlock = robot.see("blue_block");
    tip = robot.tip();
    if (!currentBlock || Math.hypot(currentBlock.x - tip.x, currentBlock.y - tip.y) > 0.06 || currentBlock.z < 0.08) {
        robot.log("Error: Block slipped out during transit. Aborting stack to prevent knocking over cup.");
        return;
    }

    // Final cup position check right before descending
    cup = robot.see("red_cup") || cup;

    robot.log("Descending to stack...");
    yield* robot.moveTo(cup.x, cup.y, 0.125);

    robot.log("Releasing block...");
    yield* robot.open();

    yield* robot.moveTo(cup.x, cup.y, transitZ);

    robot.log("task complete");
    robot.done();
}
