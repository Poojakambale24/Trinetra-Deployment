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
const ms=w=>(wc[w]%10000)/9999;
const review=html.slice(html.indexOf("$('review-classification').onclick="),html.indexOf("$('next-csv-alert').onclick="));
const tick=html.slice(html.indexOf('function tick(quiet,'),html.indexOf('function outcome('));
const outcome=html.slice(html.indexOf('function outcome('),html.indexOf('function pick('));
function makeContext(extra){
 const elements={};
 const ctx={dec,ms,$:id=>elements[id]??=( {textContent:'',hidden:false} ),...extra};
 vm.createContext(ctx);vm.runInContext(tick+outcome+review,ctx);return ctx;
}
test('archived event 823 advances from uncertain to the actual later named window',()=>{
 const seg=data.segs.find(s=>s.k==='manipulation'&&s.e==='823');
 assert.ok(seg);
 const ev={seg,wins:[]};
 const make=w=>({w,gi:seg.w0+w,seg,ev,post:w+19>=seg.on});
 for(let w=0;w<=12;w++)ev.wins.push(make(w));
 assert.equal(dec(seg.w0+12,0),4);
 const ctx=makeContext({upload:null,sel:0,cur:{seg,w:13,ev},wins:[make(12)],paused:false,
  queue:[],session:[ev],pushSteps(){},pauseAtAlert(){},ratio:()=>1.01,
  DETS:[{n:'PatchAD'},{n:'DTAAD'},{n:'Statistical'},{n:'Isolation Forest'}],
  NM:['None','Operational','Manipulation','Replay','Unconfirmed'],
  vals:[],sAtk:[],sBnd:[],VIEW:200,nW:0,nNorm:0,falseCounts:[0,0,0,0],alertLog:[],
  draw(){}});
 ctx.$('review-classification').onclick();
 assert.equal(ctx.wins.at(-1).w,17);
 assert.equal(ctx.paused,true);
 assert.equal(ctx.outcome(ev,0).v,2);
 assert.ok(Math.abs(ctx.outcome(ev,0).conf-.987)<.001);
 assert.match(ctx.$('review-note').textContent,/5 windows/);
});
test('review does not manufacture a type when no later confident alert exists',()=>{
 const ctx=makeContext({upload:{alerts:[[true],[true],[false],[true]],types:[4,4,0,2]},
  sel:0,wins:[{gi:19}],seekUploaded(){throw Error('must not cross an alert gap')}});
 ctx.$('review-classification').onclick();
 assert.match(ctx.$('review-note').textContent,/No later confident/);
});
test('uploaded review seeks only within the same alert run',()=>{
 let target;
 const ctx=makeContext({upload:{alerts:[[true],[true],[true]],types:[4,4,3]},
  sel:0,wins:[{gi:19}],seekUploaded:i=>{target=i},paused:false});
 ctx.$('review-classification').onclick();
 assert.equal(target,21);assert.equal(ctx.paused,true);
});
