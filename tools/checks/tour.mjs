// Opens every panel and one building of every kind on the finished works, then runs a launch to the ending. Any page error is a failure.
import {run} from './lib.mjs'; import assert from 'assert'; await run(async a=>{ const {p}=a; const ev=(f,...x)=>p.evaluate(f,...x);
 await p.waitForFunction(()=>ESC.playing); await p.waitForTimeout(500); const seen=[];
 for(const k of ['pack','tree','ledger','chart','prints','help','menu','saves']){ await ev(k=>{ESC.ui.show(k)},k); await p.waitForTimeout(260); const n=await ev(()=>document.querySelectorAll('#panels .panel').length); assert(n>0,'panel '+k); if(k==='ledger') for(let i=0;i<4;i++){ await ev(i=>document.querySelectorAll('#panels .tabs button')[i].click(),i); await p.waitForTimeout(150); await a.shot('tour-ledger'+i); } else await a.shot('tour-'+k); await ev(()=>ESC.ui.closeAll()); }
 const kinds=await ev(()=>{const o={};for(let i=0;i<4096;i++){let e;try{e=ESC.e.json(2,i)}catch{break} if(e?.kind&&!(e.kind in o))o[e.kind]=i} return o}); let n=0;
 for(const [k,i] of Object.entries(kinds)){ await ev(([i,k])=>ESC.ui.building(i,k),[i,+k]); await p.waitForTimeout(60); if(n++%6===0) await a.shot('tour-b'+k); await ev(()=>ESC.ui.closeAll()); }
 console.log('kinds opened',n); const errs=a.errs.filter(e=>!/favicon/.test(e)); assert(!errs.length,'no errors: '+errs[0]);
},[1440,900],{path:'play/?works',max:80000});
