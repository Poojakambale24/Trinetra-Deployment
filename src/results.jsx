import React, {useEffect, useRef, useState} from "react";
import {resultFigures} from "./result-figures.js";

function FigureDialog({figure,close,trigger}){
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>{if(dialog.open)dialog.close();trigger.current?.focus()};
  },[]);
  const [title,path,description]=figure;
  return <dialog ref={ref} className="figure-dialog" aria-labelledby="figure-title" onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="dialog-content">
      <div className="panel-head"><h2 id="figure-title">{title}</h2><button onClick={close} autoFocus>Close ×</button></div>
      <img src={"./assets/"+path} alt={title}/>
      <p className="muted">{description}</p>
      <a href={"./assets/"+path} target="_blank" rel="noopener">Open original image ↗</a>
    </div>
  </dialog>;
}
function FigureGrid({figures,open}){
  return <div className="figure-grid">{figures.map(figure=><article className="figure-card" key={figure[1]}>
    <button className="figure-preview" onClick={e=>open(figure,e.currentTarget)} aria-label={"Enlarge "+figure[0]}>
      <img src={"./assets/"+figure[1]} alt={figure[0]} loading="lazy"/>
    </button>
    <div className="figure-copy"><h3>{figure[0]}</h3><p className="muted">{figure[2]}</p></div>
  </article>)}</div>;
}
export function Results(){
  const [figure,setFigure]=useState(null);
  const trigger=useRef(null);
  function open(f,element){trigger.current=element;setFigure(f)}
  return <>
    <div className="page-heading"><h1>Results</h1><p>Recorded model evaluation.</p></div>
    <section className="panel"><h2>Model prediction results</h2><p className="muted">Independent evaluation of PatchAD, DTAAD and Isolation Forest, with the statistical reference where shown.</p>
      <FigureGrid figures={resultFigures.models} open={open}/></section>
    <section className="panel"><h2>Isolation Forest analysis</h2><FigureGrid figures={resultFigures.isolation} open={open}/></section>
    {figure&&<FigureDialog figure={figure} close={()=>setFigure(null)} trigger={trigger}/>}
  </>;
}
