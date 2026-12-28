import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../demo/index.html',import.meta.url),'utf8');
const archive={window:{}};
vm.runInNewContext(await readFile(new URL('../demo/data.js',import.meta.url),'utf8'),archive);
const data=archive.window.DEMO_DATA;
function unpack(s,T){const b=Uint8Array.from(Buffer.from(s,'base64'));return new T(b.buffer)}
const wr=unpack(data.W,Uint16Array),wc=unpack(data.C,Uint32Array);
const dec=(w,j)=>Math.floor(wr[w*5+4]/5**j)%5;
const pat=w=>Math.floor(wc[w]/10000),ms=w=>(wc[w]%10000)/9999;
const tick=html.slice(html.indexOf('function tick(quiet,'),html.indexOf('function outcome('));
const outcome=html.slice(html.indexOf('function outcome('),html.indexOf('function pick('));
const gauge=html.slice(html.indexOf('function setGauge('),html.indexOf('function side(){'));
test('event 493 continues through unconfirmed windows and pauses at named manipulation',()=>{
 const seg=data.segs.find(s=>s.e==='493'&&s.k==='manipulation');
 const ev={seg,wins:[]};let pauses=0;
 const ctx={upload:null,cur:{seg,w:0,ev},queue:[],session:[ev],wins:[],vals:[],sAtk:[],sBnd:[],
  VIEW:200,nW:0,nNorm:0,falseCounts:[0,0,0,0],alertLog:[],sel:0,dec,pat,ms,
  DETS:[{n:'PatchAD'},{n:'DTAAD'},{n:'Statistical'},{n:'Isolation Forest'}],
  NM:['None','Operational','Manipulation','Replay','Unconfirmed'],pushSteps(){},ratio:()=>1,
  $:()=>({textContent:''}),pauseAtAlert(){pauses++}};
 vm.createContext(ctx);vm.runInContext(tick+outcome,ctx);
 for(let i=0;i<=12;i++)ctx.tick(false);
 assert.equal(pauses,0);assert.equal(ctx.outcome(ev,0).v,4);
 assert.equal(pat(ctx.outcome(ev,0).best.gi),2);
 for(let i=13;i<=18;i++)ctx.tick(false);
 assert.equal(pauses,1);assert.equal(ctx.outcome(ev,0).v,2);
 assert.ok(Math.abs(ctx.outcome(ev,0).conf-.989)<.001);
});
test('gauge names candidate and score without rounding to 100 percent',()=>{
 const els={};const $=id=>els[id]??={style:{},textContent:'',setAttribute(){}};
 const ctx={$ ,K:{man:'red',rep:'gold'}};
 vm.createContext(ctx);vm.runInContext(gauge,ctx);
 ctx.setGauge(.448,'orange','Manipulation',true);
 assert.equal($('gName').textContent,'Manipulation');
 assert.equal($('gPct').textContent,'0.448');
 assert.equal($('gauge-label').textContent,'Top candidate score');
 ctx.setGauge(.989,'red','Manipulation');
 assert.equal($('gPct').textContent,'0.989');
 assert.equal($('gauge-label').textContent,'Classifier score');
});
test('verdict, classifier and activity use the same named event window',()=>{
 const seg=data.segs.find(s=>s.e==='493'&&s.k==='manipulation');
 const ev={seg,activityId:'493',wins:[]};
 for(let w=0;w<=18;w++)ev.wins.push({w,gi:seg.w0+w,post:w+19>=seg.on,seg,ev,t:seg.t+(w+19)*90});
 const elements={};
 const $=id=>elements[id]??={style:{},textContent:'',innerHTML:'',setAttribute(){},replaceChildren(){}};
 const records=[];
 const ctx={$ ,document:{createElement:()=>({})},upload:null,wins:ev.wins,session:[ev],sel:0,VIEW:200,
  nW:19,nNorm:0,falseCounts:[0,0,0,0],dec,pat,ms,ratio:(w,j)=>wr[w*5+j]/10000,
  NM:['None','Operational','Manipulation','Replay','Uncertain'],TY:{manipulation:2,replay:3},
  DETS:[{n:'PatchAD',p:'Fixed primary',fpr:'4.9%'},{n:'DTAAD'},{n:'Statistical'},{n:'Isolation Forest'}],
  K:{ok:'green',man:'red',rep:'gold',warn:'amber',dim:'grey'},fmt:()=>'',CH:k=>'Ch '+[14,21,29][k],
  renderQueue(){},TrinetraActivity:{record:r=>records.push(r),render(){}}};
 const side=html.slice(html.indexOf('function side(){'),html.indexOf('function loop('));
 vm.createContext(ctx);vm.runInContext(outcome+gauge+side,ctx);ctx.side();
 assert.equal($('gName').textContent,'Manipulation');
 assert.equal($('gPct').textContent,'0.989');
 assert.equal($('vType').textContent,'Manipulation · Ch 21');
 assert.equal(records.at(-1).predicted,2);
 assert.match($('vDetD').textContent,/PatchAD.*XGBoost/);
});
