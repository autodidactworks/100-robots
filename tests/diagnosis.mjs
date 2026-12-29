// programs that fail in a known way; the diagnosis has to name it
import fs from 'node:fs';process.argv.length=2;const {run}=await import('./run.mjs')
const pre=`const b=robot.see('blue_block'),H=.26;let c=robot.see('red_cup');yield* robot.moveTo(robot.tip().x,robot.tip().y,H);`,grab=`yield* robot.moveTo(b.x,b.y,H);yield* robot.moveTo(b.x,b.y,.022);yield* robot.close();yield* robot.moveTo(b.x,b.y,H);`
const P={beside:pre+grab+`yield* robot.moveTo(c.x,c.y-.09,H);yield* robot.moveTo(c.x,c.y-.09,.024);yield* robot.open();yield* robot.moveTo(c.x,c.y-.09,H);robot.done()`,
back:pre+grab+`yield* robot.moveTo(b.x,b.y,.024);yield* robot.open();yield* robot.moveTo(b.x,b.y,H)`,
missHigh:pre+`yield* robot.close();yield* robot.open();yield* robot.moveTo(b.x,b.y,H);yield* robot.moveTo(b.x,b.y,.075);yield* robot.close();yield* robot.moveTo(b.x,b.y,H);throw new Error('grasp failed')`,
cupFirst:pre+`yield* robot.moveTo(c.x,c.y-.12,H);yield* robot.moveTo(c.x,c.y-.12,.06);yield* robot.moveTo(c.x,c.y+.05,.06);const v=robot.see('glass_vase');yield* robot.moveTo(v.x,v.y-.12,H);yield* robot.moveTo(v.x,v.y-.12,.1);yield* robot.moveTo(v.x,v.y+.05,.1)`,
hold:pre+grab+`yield* robot.moveTo(c.x,c.y,H)`,loop:pre+grab+`for(;;){yield* robot.moveTo(c.x,c.y,H);yield* robot.moveTo(c.x,c.y-.02,H)}`,never:pre+`yield* robot.moveTo(b.x,b.y,H)`,crash:pre+grab+`null.x`,
high:pre+grab+`yield* robot.moveTo(c.x+.018,c.y,H);yield* robot.open();yield* robot.moveTo(c.x,c.y,H+.03)`,
rest:pre+grab+`yield* robot.moveTo(c.x,c.y,H);yield* robot.moveTo(c.x,c.y,.128);yield* robot.open();yield* robot.moveTo(c.x,c.y,.2);yield* robot.close();yield* robot.moveTo(c.x,c.y,.15)`}
const EXPECT={beside:'beside',back:'beside',missHigh:'miss',cupFirst:'cup',hold:'holding',loop:'time',never:'miss',crash:'crash',high:'PASS',rest:'PASS'}
let wrong=0
for(const k in P)for(const i of [0,1,2,3]){if(k==='loop'&&i)continue
 const r=await run('function* program(robot){'+P[k]+'}',i,0,false),got=r.ok?'PASS':r.cause.cause;if(got!==EXPECT[k])wrong++
 console.log(got===EXPECT[k]?'ok  ':'FAIL',k,'room',i,got,'|',r.cause?.text??'')}
console.log(wrong?wrong+' wrong':'every diagnosis as expected');process.exit(wrong?1:0)
