import fs from 'node:fs';const HERE=new URL('.',import.meta.url).pathname;const D=HERE+'data/',L=['blind','hint','score','positions','steps','causes'],F=['score','positions','steps','causes'],J=n=>{try{return JSON.parse(fs.readFileSync(D+n+'.json'))}catch{return null}}
const med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return(s[(n-1)>>1]+s[n>>1])/2},mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const sign=d=>{const n=d.length,t=Math.abs(d.reduce((a,b)=>a+b,0));let c=0;for(let m=0;m<2**n;m++){let s=0;for(let i=0;i<n;i++)s+=(m>>i&1?1:-1)*d[i];if(Math.abs(s)>=t-1e-9)c++}return c/2**n}
const rows=[];let miss=[];const sc=n=>J(n+'.score')??{broken:'missing',ok:0,said:0}
const un=n=>{const u=J(n+'.unseen');if(!u)miss.push(n);return u?.ok??0}
for(const m of 'ab')for(let k=1;k<=8;k++){const id=m+'0'+k;for(const l of L){const n=[`${id}-1`,`${id}-2-${l}`,`${id}-3-${l}`],s=n.map(sc),std=s.map(x=>x.broken?0:x.ok),said=s.map(x=>x.said),u=n.map(un);let b=0;std.forEach((v,i)=>{if(v>=std[b])b=i});rows.push({m,k,l,std,u,said,bestStd:b,best:u[b]})}}
console.log('missing',[...new Set(miss)].join())
for(const m of ['a','b','ab']){const A=rows.filter(r=>m.includes(r.m)),R=A.filter(r=>F.includes(r.l));console.log('\n==',m);const f=l=>A.filter(r=>r.l===l)
 console.log('first unseen med',med(f('score').map(r=>r.u[0])),'mean',mean(f('score').map(r=>r.u[0])).toFixed(1),f('score').map(r=>r.u[0]).join())
 for(const l of L){const x=f(l).map(r=>r.u[2]),d=x.map((v,i)=>v-f('score')[i].u[2]);console.log(l.padEnd(9),'final med',med(x),'mean',mean(x).toFixed(1),x.join(),'| best-kept med',med(f(l).map(r=>r.best)),'mean',mean(f(l).map(r=>r.best)).toFixed(1),'| p',sign(d).toFixed(2))}
 const g=f=>R.map(f);console.log('all branches: last',med(g(r=>r.u[2])),mean(g(r=>r.u[2])).toFixed(1),'best',med(g(r=>r.best)),mean(g(r=>r.best)).toFixed(1),'| third worse than second by >10 (unseen):',R.filter(r=>r.u[2]<r.u[1]-10).length,'better by >10',R.filter(r=>r.u[2]>r.u[1]+10).length,'of',R.length)
 const by=[...new Set(R.map(r=>r.m+r.k))].map(c=>mean(R.filter(r=>r.m+r.k===c).map(r=>r.best-r.u[2])));console.log('best minus last per chat',by.map(v=>v.toFixed(0)).join(),'p',sign(by).toFixed(4))
 const fl=[...new Set(R.map(r=>r.m+r.k))].map(c=>mean(R.filter(r=>r.m+r.k===c).map(r=>r.u[2]-r.u[0])));console.log('last minus first per chat',fl.map(v=>v.toFixed(0)).join(),'p',sign(fl).toFixed(4))
 console.log('std vs unseen final: mean',mean(g(r=>r.std[2])).toFixed(1),mean(g(r=>r.u[2])).toFixed(1))
 const chats=[...new Set(R.map(r=>r.m+r.k))],av=(c,ls)=>mean(A.filter(r=>r.m+r.k===c&&ls.includes(r.l)).map(r=>r.u[2]));for(const [n,x,y] of [['feedback - blind',F,['blind']],['feedback - hint',F,['hint']],['hint - blind',['hint'],['blind']],['score only - hint',['score'],['hint']]]){const d=chats.map(c=>av(c,x)-av(c,y));console.log(n,mean(d).toFixed(1),'p',sign(d).toFixed(4),d.map(v=>v.toFixed(0)).join())}
 console.log('false claims first',mean(f('score').map(r=>r.said[0]-r.std[0])).toFixed(0),'last',mean(g(r=>Math.max(0,r.said[2]-r.std[2]))).toFixed(0))}
fs.writeFileSync(HERE+'rows.json',JSON.stringify(rows))
