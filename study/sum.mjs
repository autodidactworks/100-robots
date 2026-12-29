import fs from 'node:fs';const HERE=new URL('.',import.meta.url).pathname;const D=HERE+'data/',L=['score','positions','steps','causes'],get=n=>{try{return JSON.parse(fs.readFileSync(D+n+'.score.json'))}catch{return null}}
const val=(k,l)=>{const f=get(k+'-1');if(!f)return null;const s=[f];for(let r=2;r<=3;r++){const p=s.at(-1);if(!p.broken&&p.ok===100){s.push(p);continue}const q=get(`${k}-${r}-${l}`);if(!q)break;s.push(q)}return s.map(x=>x.ok)}
const sign=(d)=>{const n=d.length,t=Math.abs(d.reduce((a,b)=>a+b,0));let c=0;for(let m=0;m<2**n;m++){let s=0;for(let i=0;i<n;i++)s+=(m>>i&1?1:-1)*d[i];if(Math.abs(s)>=t-1e-9)c++}return c/2**n}
const med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return(s[(n-1)>>1]+s[n>>1])/2}
export const out={}
for(const m of ['a','b']){const rows=[];for(let k=1;k<=8;k++){const id=m+String(k).padStart(2,'0');rows.push(Object.fromEntries(L.map(l=>[l,val(id,l)])))}
 out[m]=rows;console.log(m);for(const l of L)console.log(l.padEnd(10),rows.map(r=>(r[l]??[]).join('>')).join('  '))
 const full=rows.filter(r=>L.every(l=>r[l]?.length===3));console.log('complete',full.length);if(full.length)for(const l of L)console.log(l,'median 2nd',med(full.map(r=>r[l][1])),'final',med(full.map(r=>r[l][2])),'mean',(full.reduce((a,r)=>a+r[l][2],0)/full.length).toFixed(1),l==='score'?'':'p vs score '+sign(full.map(r=>r[l][2]-r.score[2])).toFixed(3))}
const all=[...out.a,...out.b].filter(r=>L.every(l=>r[l]?.length===3));if(all.length)for(const l of L.slice(1))console.log('both models',all.length,l,'mean gain over score',(all.reduce((a,r)=>a+r[l][2]-r.score[2],0)/all.length).toFixed(1),'p',sign(all.map(r=>r[l][2]-r.score[2])).toFixed(3))
