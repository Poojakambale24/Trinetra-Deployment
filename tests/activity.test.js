import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../demo/activity.js',import.meta.url),'utf8');
function open(){
 const elements={};
 const doc={getElementById:id=>elements[id]??={textContent:'',children:[],replaceChildren(){this.children=[]},append(...x){this.children.push(...x)}},
  createElement:()=>({textContent:'',children:[],append(...x){this.children.push(...x)}})};
 const context={document:doc,localStorage:{getItem(){throw Error('no saved history')},setItem(){throw Error('no saved history')}}};
 vm.createContext(context);vm.runInContext(source,context);return {a:context.TrinetraActivity,e:elements};
}
test('chart displays current event names and values as text',()=>{
 const {a,e}=open();
 a.record({id:'1',injected:'manipulation',status:'det',predicted:4,candidate:2,score:.6,channel:0});a.render();
 assert.equal(e['activity-total'].textContent,'Current event');
 assert.equal(e['activity-predicted'].textContent,'Uncertain · top candidate Manipulation');
 const rows=e['activity-bars'].children;
 assert.equal(rows[2].children[0].textContent,'Classifier score');
 assert.equal(rows[2].children[1].textContent,'0.600');
 a.record({id:'2',injected:'replay',status:'det',predicted:3,score:.99});a.render();
 assert.equal(e['activity-injected'].textContent,'Replay');
 assert.equal(e['activity-bars'].children[2].children[1].textContent,'0.990');
});
test('reset clears the chart and refresh has no stored events',()=>{
 const {a,e}=open();
 const r={id:'1',injected:'replay',status:'det',predicted:3};
 a.record(r);a.render();a.clear();a.record(r);a.render();
 assert.equal(e['activity-total'].textContent,'No current event');
 const fresh=open();fresh.a.render();
 assert.equal(fresh.e['activity-total'].textContent,'No current event');
});
