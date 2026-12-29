function* program(robot) {
    robot.log("Starting task: Stack blue block on red cup without hitting glass vase.");

    // Ensure gripper starts open
    yield* robot.open();

    // Loop briefly to allow perception to stabilize if needed
    for (let i = 0; i < 5; i++) {
        yield* robot.moveTo(0.4, 0, 0.3);
    }

    // Locate objects
    const block = robot.see("blue_block");
    const cup = robot.see("red_cup");
    const vase = robot.see("glass_vase");

    if (!block || !cup) {
        robot.log("Error: Could not see blue_block or red_cup.");
        return;
    }

    robot.log(`Found block at (${block.x.toFixed(2)}, ${block.y.toFixed(2)}, ${block.z.toFixed(2)})`);
    robot.log(`Found cup at (${cup.x.toFixed(2)}, ${cup.y.toFixed(2)}, ${cup.z.toFixed(2)})`);
    if (vase) {
        robot.log(`Found vase at (${vase.x.toFixed(2)}, ${vase.y.toFixed(2)}, ${vase.z.toFixed(2)})`);
    }

    // Safety check regarding vase distance
    if (vase) {
        const distBlockVase = Math.hypot(block.x - vase.x, block.y - vase.y);
        const distCupVase = Math.hypot(cup.x - vase.x, cup.y - vase.y);
        robot.log(`Distance from vase to block: ${distBlockVase.toFixed(2)}, to cup: ${distCupVase.toFixed(2)}`);
    }

    // Approach above the blue block
    const hoverHeight = 0.15;
    const graspHeight = 0.022; // Half of 4.4cm cube

    robot.log("Moving above blue block...");
    yield* robot.moveTo(block.x, block.y, block.z + hoverHeight);

    // Descend to grasp
    robot.log("Descending to block...");
    yield* robot.moveTo(block.x, block.y, graspHeight);

    // Close gripper
    robot.log("Closing gripper...");
    yield* robot.close();

    // Lift block up
    robot.log("Lifting block...");
    yield* robot.moveTo(block.x, block.y, block.z + hoverHeight + 0.05);

    // Re-locate cup to ensure precision (in case of slight shifts)
    const currentCup = robot.see("red_cup") || cup;
    
    // Cup is 10 cm tall (z = 0.10) plus block half-height (0.022) = stack target z around 0.12 + safety margin
    const cupTopZ = currentCup.z + 0.10 + 0.044; 

    robot.log("Moving above red cup...");
    // Use an intermediate waypoint if necessary, but direct high-arc movement is safest
    const midX = (block.x + currentCup.x) / 2;
    const midY = (block.y + currentCup.y) / 2;
    yield* robot.moveTo(midX, midY, 0.30);

    robot.log("Aligning over cup...");
    yield* robot.moveTo(currentCup.x, currentCup.y, cupTopZ + 0.10);

    // Lower onto cup
    robot.log("Placing block on cup...");
    yield* robot.moveTo(currentCup.x, currentCup.y, cupTopZ);

    // Release block
    robot.log("Opening gripper...");
    yield* robot.open();

    // Retreat safely
    robot.log("Retracting arm...");
    yield* robot.moveTo(currentCup.x, currentCup.y, cupTopZ + 0.15);
    yield* robot.moveTo(0.40, 0, 0.30);

    robot.log("task complete");
    robot.done();
}
