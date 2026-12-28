(()=>{
const card=document.createElement('section');
card.className='card quick-upload';
card.innerHTML=`<h2>Upload CSV</h2>
<label for="units" class="lbl">Data format</label>
<select id="units" class="monitor-select"><option value="standardized">Values already standardised</option><option value="raw">Raw values · training scaler</option></select>
<label for="file" class="lbl">Choose CSV file</label>
<div class="file-picker"><label for="file" class="pick-file">Choose file</label><input id="file" type="file" accept=".csv,text/csv"><span id="file-name">No file selected</span></div>
<button class="sec" id="show-csv" disabled>Show CSV Results</button>
<a href="sample_telemetry.csv" download>Download sample CSV</a>
<p id="upload-msg" class="mut" role="status"></p>
<div id="upload-controls" hidden>
<p id="injection-detail" class="mut" role="status"></p>
<details><summary>Simulate an attack</summary>
<label class="lbl" for="inject-type">Attack type</label>
<select id="inject-type" class="monitor-select"><option value="manipulation">Manipulation</option><option value="replay">Replay</option></select>
<label class="lbl" for="inject-channel">Target channel</label>
<select id="inject-channel" class="monitor-select"><option value="0">Ch 14</option><option value="1">Ch 21</option><option value="2">Ch 29</option></select>
<button class="sec" id="inject-upload">Inject into playback copy</button>
<button class="sec" id="restore-upload">Restore uploaded data</button></details>
<button class="sec" id="recorded-mode">Return to recorded scenarios</button>
<button class="sec" id="upload-report">Download model report</button></div>
`;
document.querySelector('.side').prepend(card);
const $=s=>document.querySelector(s);
let original=null,current=null,busy=false,selectedFile=null;
const names=['channel_14','channel_21','channel_29'];
function cells(line){
 const out=[];let s='',quoted=false;
 for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){s+='"';i++}else quoted=!quoted}
 else if(!quoted&&(c===','||c==='\t'||c===';')){out.push(s.trim());s=''}else s+=c}
 if(quoted)throw Error('Quoted fields must be on one line.');
 out.push(s.trim());return out;
}
function parse(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(l=>l.trim());
 if(lines.length<20)throw Error('At least 20 data rows are required.');
 const first=cells(lines[0]),header=first.some(v=>v===''||!Number.isFinite(Number(v)));
 let cols;
 if(header){
  const norm=s=>s.toLowerCase().replace(/[\s-]/g,'_');
  const h=first.map(norm);
  cols=[14,21,29].map(n=>h.findIndex(v=>v==='channel_'+n||v==='ch_'+n||v==='ch'+n||v===String(n)));
  if(cols.some(i=>i<0))throw Error('CSV headers must include channel_14, channel_21 and channel_29.');
 }else{if(first.length!==3)throw Error('Headerless CSV must contain exactly three channel columns.');cols=[0,1,2]}
 const data=lines.slice(header?1:0);
 if(data.length<20||data.length>10000)throw Error('Provide 20–10,000 data rows.');
 return data.map((line,i)=>{const row=cells(line);return cols.map(c=>{
  if(row[c]===undefined||row[c]===''||!Number.isFinite(Number(row[c]))||Math.abs(Number(row[c]))>1e12)
   throw Error('Invalid channel value at row '+(i+(header?2:1))+'.');
  return Number(row[c]);
 })});
}
function setBusy(b){busy=b;for(const el of card.querySelectorAll('button,input,select'))el.disabled=b;
 if(!b){$('#inject-channel').disabled=$('#inject-type').value==='replay';$('#show-csv').disabled=!selectedFile;}
}
async function infer(values,units,injections=[]){
 if(location.protocol==='file:')throw Error('Open the dashboard using start.bat to run the models.');
 const res=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({values,units})});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'Model inference failed.');
 const counts=[],last=[];
 for(let j=0;j<4;j++){counts[j]=[];last[j]=[];let count=0,previous=false,latest=-1;
  data.alerts.forEach((a,k)=>{if(a[j]){latest=k;if(!previous)count++}previous=a[j];counts[j][k]=count;last[j][k]=latest});
 }
 return {...data,X:data.values,names,injections,counts,last};
}
function show(data){current=data;window.trinetraCSVPlayback.start(data);$('#upload-controls').hidden=false}
async function run(fn){
 if(busy)return;setBusy(true);
 try{await fn()}catch(e){$('#upload-msg').textContent=e instanceof TypeError?'Model server unavailable. Start the dashboard with start.bat.':e.message||'Could not connect to the local model server.'}
 finally{setBusy(false)}
}
$('#file').onchange=e=>{
 const file=e.target.files[0];if(!file)return;
 selectedFile=file;$('#file-name').textContent=file.name;
 $('#show-csv').disabled=false;
 $('#upload-msg').textContent='File selected. Click Show CSV Results to run the models.';
 e.target.value='';
};
$('#show-csv').onclick=()=>run(async()=>{
 if(!selectedFile)return;
 const file=selectedFile;
 if(file.size>3000000)throw Error('CSV must be 3 MB or smaller.');
 $('#upload-msg').textContent='Running trained models…';
 const data=await infer(parse(await file.text()),$('#units').value);
 original=data.values.map(r=>r.slice());show(data);
 window.trinetraCSVPlayback.focusResults();
 $('#upload-msg').textContent=file.name+' · '+data.values.length+' rows · results shown';
});
$('#inject-type').onchange=()=>{$('#inject-channel').disabled=$('#inject-type').value==='replay'};
$('#inject-upload').onclick=()=>run(async()=>{
 if(!current)return;
 const X=current.values.map(r=>r.slice()),n=X.length;
 if(n<60)throw Error('Injection requires at least 60 rows.');
 const kind=$('#inject-type').value,ch=+$('#inject-channel').value;
 let start=Math.max(40,window.trinetraCSVPlayback.row()+5);if(start+20>=n)start=40;
 const end=Math.min(n,start+60);
 for(let t=0;t<end-start;t++)if(kind==='manipulation')X[start+t][ch]+=1.5*Math.min(1,(t+1)/15);
 else X[start+t]=X[start-40+(t%40)].slice();
 $('#upload-msg').textContent='Scoring simulated playback copy…';
 const data=await infer(X,'standardized',[...current.injections,{id:TrinetraActivity.id(),type:kind,channel:ch,from:start,to:end-1}]);
 show(data);window.trinetraCSVPlayback.seek(Math.max(19,start-20));
 $('#upload-msg').textContent='Simulated '+kind+' at rows '+(start+1)+'–'+end+'. Original unchanged.';
});
$('#restore-upload').onclick=()=>run(async()=>{
 if(!original)return;$('#upload-msg').textContent='Scoring original upload…';
 show(await infer(original,'standardized'));$('#upload-msg').textContent='Original uploaded data restored.';
});
$('#recorded-mode').onclick=()=>{
 window.trinetraCSVPlayback.stop();current=null;original=null;
 $('#upload-controls').hidden=true;$('#upload-msg').textContent='Recorded scenarios selected.';
};
$('#upload-report').onclick=()=>{
 if(!current)return;
 const rows=[['end_row','PatchAD_score','PatchAD_threshold','PatchAD_alert','DTAAD_score','DTAAD_threshold','DTAAD_alert','Statistical_score','Statistical_threshold','Statistical_alert','IF_score','IF_threshold','IF_alert','pattern','operational_probability','manipulation_probability','replay_probability']];
 const labels=['','Operational','Manipulation','Replay','Uncertain'];
 current.scores.forEach((scores,k)=>{const row=[k+20];for(let j=0;j<4;j++)row.push(scores[j],current.thresholds[k][j],current.alerts[k][j]);
 row.push(labels[current.types[k]],...current.probabilities[k]);rows.push(row)});
 const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');
 a.href=url;a.download='trinetra_model_report.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
})();
