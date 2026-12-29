function* program(robot){
  const H=0.25; yield* robot.open();
  const b=robot.see('blue_block'); let t=robot.tip();
  yield* robot.moveTo(t.x,t.y,H); yield* robot.moveTo(b.x,b.y,H); yield* robot.moveTo(b.x,b.y,b.z); yield* robot.close();
  yield* robot.moveTo(b.x,b.y,H); const c=robot.see('red_cup'); const g=robot.see('blue_block'); t=robot.tip();
  yield* robot.moveTo(c.x,c.y,H); yield* robot.moveTo(c.x,c.y,0.10+0.024+(t.z-g.z)); yield* robot.open(); yield* robot.moveTo(c.x,c.y,H); robot.done();
}


