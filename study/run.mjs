import fs from 'node:fs';const HERE=new URL('.',import.meta.url).pathname;import {spawn} from 'node:child_process'
const {PROMPT}=await import('./frozen/prompt.js'),D=HERE+'data/';fs.mkdirSync(D,{recursive:true})
const MODELS={'gemini-3.1-flash-lite':'a','gemini-3.5-flash-lite':'b'},LEVELS=['score','positions','steps','causes'],gate={},sleep=ms=>new Promise(r=>setTimeout(r,ms))
const slot=async(k,ms)=>{const now=Date.now();gate[k]=Math.max(now,(gate[k]??0)+ms);await sleep(gate[k]-now)}
let busy=0;const wait=[];const lock=async()=>{if(busy<4)busy++;else await new Promise(r=>wait.push(r))},free=()=>{const n=wait.shift();n?n():busy--}
const code=t=>{const b=[...t.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map(m=>m[1]);return b.findLast(x=>/program/.test(x))??b.at(-1)??t}
async function ask(model,talk,file){if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file)).text
 for(let t=0;t<8;t++){await slot(model,5000);try{const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:talk}),signal:AbortSignal.timeout(180000)});const j=await r.json()
  const text=r.ok&&j.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text??'').join('');if(text){fs.writeFileSync(file,JSON.stringify({model:j.modelVersion,usage:j.usageMetadata,at:new Date().toISOString(),text}));return text}
  console.log(file.split('/').pop(),r.status,JSON.stringify(j).slice(0,200))}catch(e){console.log(file.split('/').pop(),e.message)}await sleep(20000*(t+1))}
 return null}
async function score(js,out){if(fs.existsSync(out))return JSON.parse(fs.readFileSync(out));await lock();try{await new Promise(r=>{const p=spawn('node',[HERE+'score.mjs',js,out],{stdio:'inherit',env:{...process.env,SITE:HERE+'frozen/'}}),t=setTimeout(()=>p.kill('SIGKILL'),600000);p.on('exit',()=>{clearTimeout(t);r()})})}finally{free()}
 if(!fs.existsSync(out))fs.writeFileSync(out,JSON.stringify({ok:0,said:0,broken:'the program froze',notes:null}));return JSON.parse(fs.readFileSync(out))}
async function step(model,talk,name){const text=await ask(model,talk,D+name+'.answer.json');if(!text)return null;fs.writeFileSync(D+name+'.js',code(text));const s=await score(D+name+'.js',D+name+'.score.json');console.log(name,s.ok,s.said,s.broken??'');return{s,talk:[...talk,{role:'model',parts:[{text}]}]}}
const note=(s,l)=>s.broken?`Your program did not run: ${s.broken}. Send the whole fixed program, as one js code block.`:s.notes?.[l]
async function chat(model,k){const id=MODELS[model]+String(k).padStart(2,'0'),first=await step(model,[{role:'user',parts:[{text:PROMPT}]}],id+'-1');if(!first)return
 await Promise.all(LEVELS.map(async l=>{let c=first;for(let r=2;r<=3;r++){const n=note(c.s,l);if(!n)return console.log(id,l,'reached 100');c=await step(model,[...c.talk,{role:'user',parts:[{text:n}]}],`${id}-${r}-${l}`);if(!c)return}}))}
const jobs=[];for(let k=1;k<=8;k++)for(const m in MODELS)jobs.push([m,k]);await Promise.all(Array.from({length:6},async()=>{for(let j;j=jobs.shift();)await chat(...j)}));console.log('ALL DONE')
