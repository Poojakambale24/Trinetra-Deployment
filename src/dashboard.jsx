import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {Results} from "./results.jsx";

const tabs = [["replay","Telemetry Monitor"],["models","Model Comparison"],["results","Results"]];
const names = {IF_primary_budget_reference:"Isolation Forest",DTAAD_adaptive_primary:"DTAAD",PatchAD_fixed_primary:"PatchAD",Statistical_fixed_reference:"Statistical"};
const full = {IF_primary_budget_reference:"Isolation Forest",DTAAD_adaptive_primary:"Dual TCN-Attention Networks for Anomaly Detection",PatchAD_fixed_primary:"Patch-based MLP-Mixer anomaly detector",Statistical_fixed_reference:"Statistical shift reference"};
const colors = {DTAAD:"#ad9cff",PatchAD:"#49d6e9",Statistical:"#91a6ba","Isolation Forest":"#e9b55b"};
const data = () => window.SPACEORYN_DATA.detectors;
const pct = n => Number.isFinite(n)?(n*100).toFixed(1)+"%":"—";
const routeFromHash = () => {
  const hash=location.hash.slice(1);
  if(hash==="demo" || hash==="telemetry") return "replay";
  return tabs.some(([id])=>id===hash)?hash:"replay";
};
function downloadCSV(){
  const rows=[["Detector","Normal candidate FPR","Window precision","Window recall","Window F1","Operational detected","Operational events","Manipulation detected","Manipulation events","Replay detected","Replay events"],
    ...data().map(m=>[names[m.config_id],m.normal_fpr,m.window_precision,m.window_recall,m.window_f1,m.operational_detected,m.operational_events,m.manipulation_detected,m.manipulation_events,m.replay_detected,m.replay_events])];
  const cell=v=>{let s=String(v??"");if(/^[=+@\t\r-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(cell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="trinetra-model-comparison.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Header({route}){
  return <header className="site-header"><div className="header-inner">
    <a className="brand" href="./index.html" aria-label="Trinetra home"><span className="trinetra-symbol" aria-hidden="true"/><span className="trinetra-brand-text"><strong className="trinetra-brand-name">Trinetra</strong><span className="trinetra-tagline">Detect the Unseen</span></span></a>
    <nav aria-label="Dashboard sections">{tabs.map(([id,label])=><a key={id} href={"#"+id} aria-current={route===id?"page":undefined}>{label}</a>)}</nav>
  </div></header>;
}
function MetricsTable(){
  return <div className="table-wrap"><table><thead><tr><th>Detector</th><th>Normal FPR</th><th>Precision</th><th>Recall</th><th>F1</th><th>Operational</th><th>Manipulation</th><th>Replay</th></tr></thead>
    <tbody>{data().map(m=><tr key={m.config_id}><th scope="row">{names[m.config_id]}<small>{full[m.config_id]}</small></th><td>{pct(m.normal_fpr)}</td><td>{pct(m.window_precision)}</td><td>{pct(m.window_recall)}</td><td>{pct(m.window_f1)}</td><td>{m.operational_detected}/{m.operational_events}</td><td>{m.manipulation_detected}/{m.manipulation_events}</td><td>{m.replay_detected}/{m.replay_events}</td></tr>)}</tbody></table></div>;
}
const options=[["normal_fpr","Normal FPR"],["window_precision","Precision"],["window_recall","Recall"],["window_f1","F1"],["operational_recall","Operational recall"],["manipulation_recall","Manipulation recall"],["replay_recall","Replay recall"]];
function Comparison(){
  const [metric,setMetric]=useState("normal_fpr");
  return <>
    <div className="page-heading"><p className="eyebrow">Held-out evaluation</p><h1>Model Comparison</h1><p>Compare the recorded detector policies on Mission 1.</p></div>
    <section className="panel"><div className="panel-head"><h2>Independent test results</h2><button onClick={downloadCSV}>Export CSV</button></div>
      <MetricsTable/><p className="muted">Normal candidates are not certified clean. Window metrics use the constructed evaluation mixture. Event counts include uncovered events.</p></section>
    <section className="panel"><div className="panel-head"><h2>Detector comparison</h2><label>Metric <select value={metric} onChange={e=>setMetric(e.target.value)}>{options.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label></div>
      <div className="bars">{data().map(m=><div className="bar-row" key={m.config_id}><span>{names[m.config_id]}</span><div className="track"><i style={{width:(m[metric]||0)*100+"%",background:colors[names[m.config_id]]}}/></div><b>{pct(m[metric])}</b></div>)}</div></section>
  </>;
}
function App(){
  const [route,setRoute]=useState(routeFromHash);
  useEffect(()=>{const change=()=>{setRoute(routeFromHash());window.scrollTo(0,0)};window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change)},[]);
  useEffect(()=>{if(!tabs.some(([id])=>id===location.hash.slice(1)))history.replaceState(null,"","#"+route);document.title=tabs.find(([id])=>id===route)[1]+" | Trinetra"},[route]);
  useEffect(()=>{const message=e=>{const frame=document.querySelector(".demo-frame");if(frame && e.source===frame.contentWindow && Number.isFinite(e.data?.trinetraHeight)&&e.data.trinetraHeight>100)frame.style.height=e.data.trinetraHeight+"px"};
    window.addEventListener("message",message);return()=>window.removeEventListener("message",message)},[]);
  return <><a className="skip-link" href="#main" onClick={e=>{e.preventDefault();document.getElementById("main")?.focus()}}>Skip to content</a><Header route={route}/>
    <main id="main" tabIndex="-1" className={route==="replay"?"monitor-main":""}>
      {route==="results"?<Results/>:route==="models"?<Comparison/>:<>
        <iframe className="demo-frame" src="./demo/index.html" title="Telemetry detection and CSV analysis"/></>}
    </main></>;
}
createRoot(document.getElementById("dashboard-root")).render(<App/>);
