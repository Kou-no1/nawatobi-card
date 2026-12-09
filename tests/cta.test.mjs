// Run: node --test tests/cta.test.mjs (Node 22+).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as core from '../core.js';
import * as ruby from '../ruby.js';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const build=(raw=null)=>{
 const store=new Map(raw===null?[]:[[core.KEY,raw]]);
 const engine=new core.StorageEngine({storage:()=>({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)})});
 const mock={addEventListener(){},querySelector(){return null}};
 const body=app.replace(/^import .*?;\n/gm,'').replace(/\brender\(\);\s*$/,'');
 const deps={...core,...ruby};const keys=Object.keys(deps).filter(k=>k!=='StorageEngine');
 return new Function(...keys,'StorageEngine','document','window','navigator','location','confirm',body+'\nrender=()=>{}; return {engine,home,recordPage,practicePage,growthPage,handle,p,getDraft:()=>draft,getConfig:()=>config,setPage:v=>{page=v},getGrowth:()=>[growthType,growthDur]};')(...keys.map(k=>deps[k]),class{constructor(){return engine}},mock,mock,{}, {protocol:'file:'},()=>true);
};
const cases=[
 ['home has four direct actions',()=>{const a=build(),h=a.home();assert.equal((h.match(/class="action-card/g)||[]).length,4);assert.ok(h.indexOf('home-actions')<h.indexOf('class="hero"'));for(const m of ['timed','count','rhythm'])assert.ok(h.includes('data-mode="'+m+'"'));assert.match(h,/data-act="recommend"/)}],
 ['all three themes preserve rank hero and four cards',()=>{for(const theme of ['a','b','c']){const s=core.fresh();s.profiles[0].theme=theme;s.profiles[0].unlocked=theme!=='a';const a=build(JSON.stringify(s));assert.equal((a.home().match(/class="action-card/g)||[]).length,4);assert.match(a.home(),/class="hero"/)}}],
 ['record choices preserve draft and reject invalid options',async()=>{const a=build();a.setPage('record');const id=a.getDraft().recordID;await a.handle('recordType',{dataset:{value:'timed'}});assert.equal(a.getDraft().type,'timed');assert.equal(a.getDraft().recordID,id);assert.ok(a.getDraft().dirty);assert.match(a.recordPage(),/data-act="recordDuration"/);await a.handle('recordDuration',{dataset:{value:'300'}});assert.equal(a.getDraft().duration,300);await a.handle('recordDuration',{dataset:{value:'7'}});assert.equal(a.getDraft().duration,300);await a.handle('recordType',{dataset:{value:'practice'}});assert.doesNotMatch(a.recordPage(),/id="recCount"/)}],
 ['practice modes reach existing configuration',async()=>{const a=build();for(const m of ['timed','count','rhythm']){await a.handle('training',{dataset:{mode:m}});assert.equal(a.getConfig().mode,m);assert.match(a.practicePage(),/3秒準備/);assert.ok(a.practicePage().includes('data-mode="'+m+'" aria-pressed="true"'))}}],
 ['growth filters do not modify data',async()=>{const a=build();a.setPage('growth');const before=JSON.stringify(a.engine.data);await a.handle('growthTypeChoice',{dataset:{value:'timed'}});await a.handle('growthDurationChoice',{dataset:{value:'120'}});assert.deepEqual(a.getGrowth(),['timed',120]);assert.equal(JSON.stringify(a.engine.data),before);assert.match(a.growthPage(),/data-act="growthDurationChoice"/)}],
 ['conflict disables four entry actions and guards writes',async()=>{const a=build();a.engine.external('changed');assert.equal((a.home().match(/class="action-card[^"]*"[^>]* disabled/g)||[]).length,4);a.setPage('record');await a.handle('recordType',{dataset:{value:'timed'}});assert.equal(a.getDraft().type,'count')}],
 ['legacy key and version, practice not ranked',()=>{const s=core.fresh(),p=s.profiles[0];assert.equal(core.KEY,'digital-nawatobi-v1');assert.equal(s.version,1);core.addRecord(s,p.id,core.makeRecord({skill:0,type:'practice',date:core.today(),value:0}));assert.equal(core.days(p).length,1);assert.equal(core.best(p,0),null);assert.equal(build(JSON.stringify(s)).p().records.length,1)}],
 ['ten practice days unlock, zero count does not rank',()=>{const s=core.fresh(),p=s.profiles[0];for(let i=0;i<10;i++)core.addRecord(s,p.id,core.makeRecord({skill:0,type:'count',date:'2025-01-'+String(i+1).padStart(2,'0'),value:0}));assert.equal(core.days(p).length,10);assert.equal(p.unlocked,true);assert.ok(core.medals(p).includes(10));assert.equal(core.rankData(p).filter(x=>x.achieved).length,0);assert.equal(build(JSON.stringify(s)).p().unlocked,true)}],
 ['app and service worker version match',()=>{assert.match(app,/APP_VERSION='1\.1\.2'/);assert.match(sw,/launch-v1\.1\.2/)}]
];
for(const [name,fn] of cases)test(name,fn);
