// Read the bundled archive without changing any model output or threshold.
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const context={window:{}};
vm.runInNewContext(fs.readFileSync(new URL('../demo/data.js',import.meta.url),'utf8'),context);
const data=context.window.DEMO_DATA;
function unpack(s,T){const b=Uint8Array.from(Buffer.from(s,'base64'));return new T(b.buffer)}
const windows=unpack(data.W,Uint16Array),classes=unpack(data.C,Uint32Array);
const type=(i,j)=>Math.floor(windows[i*5+4]/5**j)%5;
const top=i=>Math.floor(classes[i]/10000);
const score=i=>(classes[i]%10000)/9999;
const detectors=['PatchAD','DTAAD','Statistical','Isolation Forest'];
const truth={manipulation:2,replay:3};
const report={note:'Archived post-onset windows. First confirmed means the first alert with a named class. Scores are quantized in the browser bundle.',detectors:{}};
let checked=0,violations=0;
for(let i=0;i<classes.length;i++)for(let j=0;j<4;j++){
 const t=type(i,j);if(!t)continue;checked++;
 // Browser serialization rounds scores, so allow a small tolerance at 0.95.
 if((t!==4&&t!==top(i))||(t===4&&score(i)>0.9502)||(t!==4&&score(i)<0.9498))violations++;
}
for(let j=0;j<4;j++){
 const result={};report.detectors[detectors[j]]=result;
 for(const kind of Object.keys(truth)){
  const c={events:0,missed:0,firstAlertNamed:0,laterNamed:0,neverNamed:0,firstNamedCorrect:0,firstNamedWrong:0};
  result[kind]=c;
  for(const s of data.segs.filter(s=>s.k===kind)){
   c.events++;
   const alerts=[];
   for(let w=0;w<s.nw;w++)if(w+19>=s.on&&type(s.w0+w,j)>0)alerts.push(s.w0+w);
   if(!alerts.length){c.missed++;continue}
   const named=alerts.find(i=>[1,2,3].includes(type(i,j)));
   if(named===undefined){c.neverNamed++;continue}
   if(named===alerts[0])c.firstAlertNamed++;else c.laterNamed++;
   if(type(named,j)===truth[kind])c.firstNamedCorrect++;else c.firstNamedWrong++;
  }
 }
}
const event=data.segs.find(s=>s.k==='manipulation'&&s.e==='823');
if(event){
 report.event823={};
 for(let j=0;j<4;j++){
  const alerts=[];
  for(let w=0;w<event.nw;w++){const i=event.w0+w;if(w+19>=event.on&&type(i,j)>0)alerts.push({window:w,ratio:windows[i*5+j]/10000,decision:type(i,j),top:top(i),score:+score(i).toFixed(3)})}
  report.event823[detectors[j]]={first:alerts[0]||null,firstNamed:alerts.find(a=>a.decision!==4)||null};
 }
}
report.checkedAlertWindowsAcrossDetectors=checked;report.serializationViolations=violations;
console.log(JSON.stringify(report,null,2));
if(violations)process.exitCode=1;
