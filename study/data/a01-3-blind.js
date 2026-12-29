function* program(robot) {
  const BLOCK_HALF = 0.022;
  const CUP_HEIGHT = 0.10;
  const VASE_CLEARANCE = 0.12; // Radius around vase to avoid
  const Z_TRAVEL = 0.16;       // Safe height above vase (14cm)

  function getDist(p1, p2) {
    return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
  }

  function* moveToAvoidingVase(x, y, z) {
    const vase = robot.see("glass_vase");
    const current = robot.tip();

    // If moving laterally, ensure we are at Z_TRAVEL to clear vase
    if (Math.abs(current.x - x) > 0.01 || Math.abs(current.y - y) > 0.01) {
      if (current.z < Z_TRAVEL) yield* robot.moveTo(current.x, current.y, Z_TRAVEL);
      
      // If path crosses too close to vase, move to an intermediate arc point
      if (vase && getDist({x: (current.x + x) / 2, y: (current.y + y) / 2}, vase) < VASE_CLEARANCE) {
        const offset = 0.2; 
        const arcX = (current.x + x) / 2 + (vase.y - current.y) * offset;
        const arcY = (current.y + y) / 2 - (vase.x - current.x) * offset;
        yield* robot.moveTo(arcX, arcY, Z_TRAVEL);
      }
      yield* robot.moveTo(x, y, Z_TRAVEL);
    }
    yield* robot.moveTo(x, y, z);
  }

  const block = robot.see("blue_block");
  const cup = robot.see("red_cup");

  if (!block || !cup) return;

  // 1. Pick up block
  yield* moveToAvoidingVase(block.x, block.y, Z_TRAVEL);
  yield* robot.open();
  yield* robot.moveTo(block.x, block.y, BLOCK_HALF);
  yield* robot.close();
  yield* robot.moveTo(block.x, block.y, Z_TRAVEL);

  // 2. Move to cup
  // Re-fetch cup position to be precise
  const currentCup = robot.see("red_cup");
  yield* moveToAvoidingVase(currentCup.x, currentCup.y, Z_TRAVEL);

  // 3. Precise stack
  // Drop block at height of cup
  yield* robot.moveTo(currentCup.x, currentCup.y, CUP_HEIGHT + BLOCK_HALF);
  yield* robot.open();
  
  // 4. Retreat
  yield* robot.moveTo(currentCup.x, currentCup.y, Z_TRAVEL);

  robot.log("task complete");
  robot.done();
}
