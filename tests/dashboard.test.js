import test from "node:test";
import assert from "node:assert/strict";
import {access,readFile} from "node:fs/promises";
import vm from "node:vm";

test("offline entry points and assets exist",async()=>{
  for(const path of ["dashboard.html","index.html","build/dashboard-react.js","src/dashboard.css","demo/index.html","demo/csv.js","demo/sample_telemetry.csv","assets/trinetra-brand.webp"]){
    await access(new URL("../"+path,import.meta.url));
  }
});
test("recorded scenarios and detector metrics are bundled",async()=>{
  const context={window:{}};
  for(const path of ["data/research-data.js","demo/data.js"]){
    vm.runInNewContext(await readFile(new URL("../"+path,import.meta.url),"utf8"),context);
  }
  assert.equal(context.window.SPACEORYN_DATA.detectors.length,4);
  assert.equal(context.window.DEMO_DATA.segs.filter(s=>s.k==="manipulation").length,300);
  assert.equal(context.window.DEMO_DATA.segs.filter(s=>s.k==="replay").length,300);

});
test("navigation excludes overview",async()=>{
  const source=await readFile(new URL("../src/dashboard.jsx",import.meta.url),"utf8");
  assert.ok(!source.includes('["overview","Overview"]'));
  assert.ok(!source.includes("function Overview"));
  assert.ok(!source.includes("Archived Playback"));
});

test("all result figures are bundled",async()=>{
  const {resultFigures}=await import("../src/result-figures.js");
  for(const group of Object.values(resultFigures))for(const [title,path,description] of group){
    assert.ok(title&&description);
    await access(new URL("../assets/"+path,import.meta.url));
  }
});
