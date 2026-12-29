// node tests/run.mjs FILE [set] [calm|stress]   FAIL=1 lists failures. Runs a program in Node with the same runner text the page uses.
import fs from 'node:fs'; import vm from 'node:vm'
// SITE picks another copy of the simulator, for example study/frozen/. The big files always come from docs/.
const DOCS=new URL('../docs/',import.meta.url),S=process.env.SITE?new URL(process.env.SITE.replace(/\/?$/,'/'),'file://'+process.cwd()+'/'):DOCS
const {loadSim,unpackMeshes,trial,seedOf}=await import(new URL('sim.js',S)),{diagnose,CAUSES}=await import(new URL('diagnose.js',S))
const pb=Uint8Array.from(Buffer.from(JSON.parse(fs.readFileSync(new URL('parts.json',DOCS))).base64,'base64'))
const wasm=await WebAssembly.compile(fs.readFileSync(new URL('mujoco.wasm',DOCS)))
const meshes=unpackMeshes(pb.buffer.slice(pb.byteOffset,pb.byteOffset+pb.length));const sim=await loadSim(wasm,meshes)
let RUNNER=fs.readFileSync(new URL('runner.js',S),'utf8');RUNNER=RUNNER.replace('__OFFSET__',RUNNER.split('\n').length-1)
export const STRESS=[{},{nudge:true},{slip:true},{shaky:true},{nudge:true,slip:true,shaky:true}]
export async function run(src,room,set,trouble){
 const ctx=vm.createContext({});ctx.self=ctx;ctx.postMessage=()=>{}
 let wait;const port={postMessage:m=>wait(structuredClone(m))}
 vm.runInContext(RUNNER+src+'\n;__go(typeof program==="undefined"?undefined:program)',ctx,{timeout:2000,filename:'evalmachine'})
 ctx.onmessage({data:port})
 const r=await trial(sim,seedOf(room,set),trouble,s=>new Promise(r=>{wait=r;port.onmessage({data:s})}))
 r.cause=diagnose(r);return r}
if(process.argv[2]&&process.argv[1].endsWith('run.mjs')){const src=fs.readFileSync(process.argv[2],'utf8'),set=+(process.argv[3]||0),mode=process.argv[4],rs=[],t=Date.now()
 for(let i=0;i<100;i++)rs.push(await (mode==='stress'?run(src,i%20,set,STRESS[Math.floor(i/20)]):run(src,i,set,mode!=='calm')))
 console.log(process.argv[2].split('/').pop(),'set',set,mode??'','ok',rs.filter(r=>r.ok).length,'said',rs.filter(r=>r.said).length,Date.now()-t,'ms')
 if(mode==='stress')console.log([0,1,2,3,4].map(k=>rs.slice(k*20,k*20+20).filter(r=>r.ok).length).join(' '))
 const n={};rs.forEach(r=>{if(r.cause)n[r.cause.cause]=(n[r.cause.cause]??0)+1});console.log(JSON.stringify(n))
 if(process.env.FAIL)rs.forEach((r,i)=>r.ok||console.log(i,r.said?'SAID':'','|',r.why,'|',r.events.map(e=>e.slice(0,14)).join(';'),'|',r.cause.cause,Math.round(r.cause.at),r.cause.text))}
