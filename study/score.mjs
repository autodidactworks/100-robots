// node score.mjs program.js out.json : scores one program on the standard 100 rooms, writes results without the films, and the four notes
import fs from 'node:fs';const [,,src,out]=process.argv;process.argv.length=2
const {run}=await import('../tests/run.mjs');const {failureNote}=await import('./frozen/prompt.js')
const code=fs.readFileSync(src,'utf8'),rs=[];let broken=''
const save=()=>{const ok=rs.filter(r=>r.ok).length;fs.writeFileSync(out,JSON.stringify({ok,said:rs.filter(r=>r.said).length,broken,done:rs.length,
 rooms:rs.map(r=>({ok:r.ok,said:r.said,why:r.why,error:r.error,events:r.events,cause:r.cause})),notes:broken||ok===100?null:Object.fromEntries(['score','positions','steps','causes'].map(l=>[l,failureNote(rs,true,l)]))}))}
try{for(let i=0;i<100;i++)rs.push({room:i,...await run(code,i,0,true)})}catch(e){broken=e.message}
save();process.exit(0)
