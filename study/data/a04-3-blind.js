function* program(robot) {
  const CLEARANCE_Z = 0.20; // Well above vase (14cm) and cup (10cm)
  const GRIP_Z = 0.02;      // Grasping height for 4.4cm block
  const PLACE_Z = 0.10 + 0.044; // Top of cup (10cm) + half block height

  const block = robot.see("blue_block");
  const cup = robot.see("red_cup");
  const vase = robot.see("glass_vase");

  if (!block || !cup) {
    robot.log("Critical objects missing");
    return;
  }

  // 1. Move to block position (pre-flight)
  yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);
  yield* robot.open();
  
  // 2. Descend and grab
  yield* robot.moveTo(block.x, block.y, GRIP_Z);
  yield* robot.close();
  
  // 3. Lift to clearance height immediately to avoid hitting anything
  yield* robot.moveTo(block.x, block.y, CLEARANCE_Z);

  // 4. Move to cup position at clearance height
  // Since we are at 20cm (above the 14cm vase), we can safely move 
  // to the cup position without checking for vase collisions.
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);

  // 5. Place on top of cup
  // Descend carefully to the top of the cup
  yield* robot.moveTo(cup.x, cup.y, PLACE_Z);
  yield* robot.open();
  
  // 6. Retract to safety
  yield* robot.moveTo(cup.x, cup.y, CLEARANCE_Z);
  
  robot.log("task complete");
  robot.done();
}
