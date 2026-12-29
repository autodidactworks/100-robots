// node unseen.mjs program.js out.json : one score on room set 1
import fs from 'node:fs';const [,,src,out]=process.argv;process.argv.length=2
const {run}=await import('../tests/run.mjs');const code=fs.readFileSync(src,'utf8'),rs=[];let broken=''
try{for(let i=0;i<100;i++)rs.push(await run(code,i,1,true))}catch(e){broken=e.message}
const n={};rs.forEach(r=>{if(r.cause)n[r.cause.cause]=(n[r.cause.cause]??0)+1})
fs.writeFileSync(out,JSON.stringify({ok:broken?0:rs.filter(r=>r.ok).length,said:rs.filter(r=>r.said).length,broken,causes:n}));process.exit(0)
