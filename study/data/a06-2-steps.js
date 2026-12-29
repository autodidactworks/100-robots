function* program(robot) {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    
    // Helper to check if block is successfully gripped
    const isHolding = () => {
        const tip = robot.tip();
        const block = robot.see("blue_block");
        const dist = Math.sqrt((tip.x - block.x)**2 + (tip.y - block.y)**2);
        return dist < 0.03; // Within 3cm
    };

    let attempts = 0;
    while (attempts < 3) {
        yield* robot.open();
        const b = robot.see("blue_block");
        yield* robot.moveTo(b.x, b.y, 0.2);
        yield* robot.moveTo(b.x, b.y, 0.02);
        yield* robot.close();

        if (isHolding()) {
            yield* robot.moveTo(b.x, b.y, 0.2);
            
            // Re-read cup position just before placing
            const cup = robot.see("red_cup");
            yield* robot.moveTo(cup.x, cup.y, 0.2);
            yield* robot.moveTo(cup.x, cup.y, 0.15);
            yield* robot.open();
            yield* robot.moveTo(cup.x, cup.y, 0.2);

            // Final check
            const finalBlock = robot.see("blue_block");
            const finalCup = robot.see("red_cup");
            const dist = Math.sqrt((finalBlock.x - finalCup.x)**2 + (finalBlock.y - finalCup.y)**2);
            
            if (dist < 0.05) { // If within 5cm, success
                robot.log("task complete");
                robot.done();
                return;
            }
        }
        attempts++;
    }
}
