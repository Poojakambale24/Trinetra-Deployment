/* Stores event summaries only. Uploaded telemetry and filenames are never stored. */
(function(root){
 'use strict';
 const key='trinetra-attack-activity-v1', limit=100;
 const types={manipulation:'Manipulation',replay:'Replay'};
 const predictions={1:'Operational',2:'Manipulation',3:'Replay',4:'Uncertain'};
 let records=[],dirty=true;
 const ignored=new Set();
 function clear(ids=[]){
  for(const r of records)ignored.add(r.id);
  for(const id of ids)ignored.add(id);
  records=[];dirty=true;render();
 }
 function id(){
  return root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 }
 function record(r){
  if(!r.id||ignored.has(r.id)||!types[r.injected])return;
  const clean={id:String(r.id),source:r.source==='CSV simulation'?'CSV simulation':'Recorded scenario',
   archiveKey:r.archiveKey?String(r.archiveKey):null,event:r.event==null?null:String(r.event),
   injected:r.injected,channel:Number.isInteger(r.channel)&&r.channel>=0&&r.channel<3?r.channel:null,
   status:['det','pending','missed'].includes(r.status)?r.status:'pending',
   predicted:[1,2,3,4].includes(r.predicted)?r.predicted:null,
   detector:['PatchAD','DTAAD','Statistical','Isolation Forest'].includes(r.detector)?r.detector:'Unknown',
   score:Number.isFinite(r.score)?r.score:null,candidate:[1,2,3].includes(r.candidate)?r.candidate:null,
   readings:Number.isInteger(r.readings)&&r.readings>=0?r.readings:null};
  const n=records.findIndex(x=>x.id===clean.id);
  if(n>=0&&JSON.stringify(records[n])===JSON.stringify(clean))return;
  if(n>=0)records[n]=clean;else records.push(clean);
  records=records.slice(-limit);dirty=true;
 }
 function summary(){
  const rows=['Manipulation','Replay','Operational','Uncertain','No alert'].map(label=>({label,injected:0,predicted:0}));
  let resolved=0,correct=0;
  for(const r of records){
   const inj=types[r.injected];rows.find(x=>x.label===inj).injected++;
   if(r.status==='det'&&predictions[r.predicted])rows.find(x=>x.label===predictions[r.predicted]).predicted++;
   if(r.status==='missed')rows[4].predicted++;
   if(r.status==='missed'||(r.status==='det'&&r.predicted!==null)){
    resolved++;if(r.status==='det'&&predictions[r.predicted]===inj)correct++;
   }
  }
  return {rows,resolved,correct};
 }
 function render(){
  if(!dirty||!root.document)return;
  const doc=root.document,by=id=>doc.getElementById(id);
  if(!by('activity-bars'))return;
  dirty=false;
  const last=records.at(-1),s=summary();
  by('activity-total').textContent=records.length+' saved event'+(records.length===1?'':'s');
  by('activity-injected').textContent=last?types[last.injected]:'—';
  by('activity-predicted').textContent=!last?'—':last.status==='det'?(last.predicted===4&&predictions[last.candidate]?'Uncertain · top candidate '+predictions[last.candidate]:(predictions[last.predicted]||'Uncertain')):
   last.status==='missed'?'No alert':last.status==='interrupted'?'Playback interrupted':'Awaiting alert';
  const channel=last?.injected==='replay'?'All channels':last?.channel!=null?'Ch '+[14,21,29][last.channel]:'';
  by('activity-detail').textContent=last?[last.source,last.event?'#'+last.event:null,channel,last.detector,
   last.readings!=null?last.readings+' injected readings':null,
   last.score!=null?'score '+last.score.toFixed(3):null].filter(Boolean).join(' · '):'No events yet';
  const bars=by('activity-bars');bars.replaceChildren();
  // Keep the same event labels and values, presented as text.
  const rows=last?[
   ['Injected type',types[last.injected]],
   ['Model prediction',last.status==='det'?(last.predicted===4&&predictions[last.candidate]?'Uncertain · candidate '+predictions[last.candidate]:(predictions[last.predicted]||'Uncertain')):last.status==='missed'?'No alert':'Awaiting alert'],
   ['Classifier score',last.score==null?'—':last.score.toFixed(3)],
   ['Channel',channel||'—']
  ]:[['Injected type','—'],['Model prediction','—'],['Classifier score','—'],['Channel','—']];
  for(const [label,value] of rows){
   const line=doc.createElement('div');line.className='activity-row';
   const title=doc.createElement('span');title.textContent=label;
   const val=doc.createElement('b');val.textContent=value;
   line.append(title,val);bars.append(line);
  }
  by('activity-total').textContent=last?'Current event':'No current event';
  by('activity-note').textContent='';

 }
 root.TrinetraActivity={id,record,render,summary,clear,latest:()=>records.at(-1)||null,
  archiveKeys:()=>records.map(r=>r.archiveKey).filter(Boolean)};
})(globalThis);
