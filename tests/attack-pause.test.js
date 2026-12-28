import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const html=await readFile(new URL('../demo/index.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
test('inline dashboard scripts parse',()=>{
 for(const script of scripts)new vm.Script(script);
});
test('uploaded playback pauses at a new alert run and can continue through it',()=>{
 const start=html.indexOf('function tickUploaded(quiet)');
 const end=html.indexOf('function seekUploaded',start);
 const fn=html.slice(start,end);
 const ctx={
  wins:[],vals:[],sAtk:[],sBnd:[],nW:0,paused:false,VIEW:200,
  upload:{X:Array.from({length:23},()=>[0,0,0]),injections:[],alerts:[[false],[true],[true],[false]],types:[0,4,2,0]},
  sel:0,pauses:0,pauseAtAlert:()=>{ctx.pauses++;ctx.paused=true;},
  $(){return {textContent:''};}
 };
 vm.createContext(ctx);vm.runInContext(fn,ctx);
 ctx.tickUploaded(false);assert.equal(ctx.pauses,0);
 ctx.tickUploaded(false);assert.equal(ctx.pauses,0);
 ctx.tickUploaded(false);assert.equal(ctx.pauses,1);
 ctx.tickUploaded(false);assert.equal(ctx.pauses,1);
});
test('recorded scenario pauses on the first post-onset selected-detector alert',()=>{
 const start=html.indexOf('function tick(quiet,');
 const end=html.indexOf('function outcome(',start);
 const fn=html.slice(start,end);
 const event={seg:{w0:0,on:20,nw:4,t:0},wins:[]};
 const ctx={
  $:()=>({textContent:''}),upload:null,cur:{seg:event.seg,w:0,ev:event},queue:[],session:[],
  wins:[],vals:[],sAtk:[],sBnd:[],VIEW:200,nW:0,nNorm:0,
  falseCounts:[0,0,0,0],alertLog:[],sel:0,DETS:[{n:'PatchAD'}],
  NM:['None','Operational','Manipulation'],pauses:0,
  pushSteps:()=>{},dec:(w,j)=>w>=1&&j===0?2:0,ratio:()=>1.2,
  pauseAtAlert:()=>{ctx.pauses++;}
 };
 vm.createContext(ctx);vm.runInContext(fn,ctx);
 ctx.tick(false);assert.equal(ctx.pauses,0);
 ctx.tick(false);assert.equal(ctx.pauses,1);
 ctx.tick(false);assert.equal(ctx.pauses,1);
});
