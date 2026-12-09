import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as core from '../core.js';
import * as ruby from '../ruby.js';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const build=(raw=null)=>{
 const storage=new Map(raw===null?[]:[[core.KEY,raw]]);
 const engine=new core.StorageEngine({storage:()=>({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)})});
 const mock={addEventListener(){},querySelector(){return null}};
 const body=app.replace(/^import .*?;\n/gm,'').replace(/\brender\(\);\s*$/,'');
 const deps={...core,...ruby},keys=Object.keys(deps).filter(k=>k!=='StorageEngine');
 return new Function(...keys,'StorageEngine','document','window','navigator','location','confirm',body+'\nrender=()=>{}; return {engine,home,ranks,recordPage,practicePage,growthPage,themesPage,videosPage,awardPage,p,config,draft,setAward:i=>{awardIndex=i},setTrial:t=>{trial=t},setGrowth:(s,t,d)=>{growthSkill=s;growthType=t;growthDur=d},setDay:d=>{selectedDay=d}};')(...keys.map(k=>deps[k]),class{constructor(){return engine}},mock,mock,{}, {protocol:'file:'},()=>true)
};
const visible=html=>html.replace(/<svg\b[\s\S]*?<\/svg>/gi,'').replace(/<span data-no-ruby>[\s\S]*?<\/span>/gi,'').replace(/<select\b[\s\S]*?<\/select>/gi,'').split(/<[^>]*>/).filter(Boolean);
function scenarios(){
 const out=[],put=(label,html)=>out.push([label,html]);
 for(const theme of ['a','b','c']){
  const state=core.fresh(),p=state.profiles[0];p.name='山田名人';p.theme=theme;p.unlocked=theme!=='a';
  const a=build(JSON.stringify(state));put('home empty '+theme,a.home());put('themes '+theme,a.themesPage());put('ranks empty '+theme,a.ranks());
 }
 const state=core.fresh(),p=state.profiles[0];p.name='山田名人';
 for(let i=0;i<core.SK.length;i++)core.addRecord(state,p.id,core.makeRecord({skill:i,type:'count',date:core.today(),value:core.SK[i][2].at(-1)}));
 core.addRecord(state,p.id,core.makeRecord({skill:0,type:'timed',date:core.today(),seconds:60,value:50}));core.addRecord(state,p.id,core.makeRecord({skill:0,type:'streak',date:core.today(),value:25}));
 const a=build(JSON.stringify(state));put('home mastered',a.home());put('ranks achieved',a.ranks());put('videos',a.videosPage());a.setAward(9);put('award',a.awardPage());
 for(const type of core.TYPES){a.draft.type=type;put('record '+type,a.recordPage())}
 a.draft.pid='other';put('record conflict',a.recordPage());a.draft.pid=a.p().id;
 for(const type of ['count','streak','timed']){a.setGrowth(0,type,60);put('growth '+type,a.growthPage())}
 for(const mode of ['count','timed','rhythm']){
  a.config.mode=mode;a.config.metro=true;a.setTrial(null);put('practice idle '+mode,a.practicePage());
  const t=new core.Trial({...a.config,pid:a.p().id,target:10},0);a.setTrial(t);put('practice prepare '+mode,a.practicePage());t.phase='running';put('practice running '+mode,a.practicePage());t.phase='result';t.completed=true;put('practice result '+mode,a.practicePage());t.interrupted=true;t.reason='途中までの練習です。';put('practice interrupted '+mode,a.practicePage());
 }
 return out
}
const tests=[
 ['explicit readings and okurigana',()=>{assert.deepEqual(ruby.rubyParts('数える'),[{text:'数',reading:'かぞ'},{text:'える'}]);assert.deepEqual(ruby.rubyParts('合計回数'),[{text:'合計',reading:'ごうけい'},{text:'回数',reading:'かいすう'}]);assert.equal(ruby.rankReading('四段'),'よだん');assert.equal(ruby.rankReading('名人'),'めいじん');assert.deepEqual(ruby.rubyParts('10日'),[{text:'10日',reading:'とおか'}]);assert.deepEqual(ruby.rubyParts('1分'),[{text:'1分',reading:'いっぷん'}]);assert.deepEqual(ruby.rubyParts('何回'),[{text:'何回',reading:'なんかい'}]);assert.equal(ruby.rubyParts('この日').at(-1).reading,'ひ');assert.equal(ruby.rubyParts('練習日')[0].reading,'れんしゅうび')}],
 ['plain source text is preserved',()=>{for(const t of ['連続回数を数える','1分 30回','10日で解放','あやとび（うしろ）','6月・20日','\u0000','<script>'])assert.equal(ruby.rubyParts(t).map(x=>x.text).join(''),t)}],
 ['preference is isolated and storage errors default on',()=>{const data=new Map([[core.KEY,'existing records']]);const storage=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});assert.equal(ruby.readRubyPreference(storage),true);assert.equal(ruby.writeRubyPreference(false,storage),true);assert.equal(ruby.readRubyPreference(storage),false);assert.equal(data.get(core.KEY),'existing records');assert.equal(ruby.readRubyPreference(()=>{throw Error('blocked')}),true);assert.equal(ruby.writeRubyPreference(false,()=>{throw Error('blocked')}),false)}],
 ['child-facing render scenarios cover all visible kanji',()=>{for(const [label,html] of scenarios())for(const s of visible(html))assert.deepEqual(ruby.missingRuby(s),[],label+': '+s)}],
 ['names are excluded from ruby',()=>{const a=build();a.p().name='山田名人';const s=a.engine.data;for(let i=0;i<2;i++)core.addRecord(s,a.p().id,core.makeRecord({skill:i,type:'count',date:core.today(),value:3}));a.setAward(0);assert.match(a.awardPage(),/<span data-no-ruby>山田名人<\/span>/);assert.match(app,/<span data-no-ruby>.*?who\?\.name/)}],
 ['native controls and PWA retain stable behavior',()=>{assert.match(app,/select\(id,SK.map\(\(s,i\)=>\[i,s\[1\]\]/);assert.match(sw,/'\.\/ruby\.js'/);assert.match(sw,/launch-v1\.1\.2/);assert.match(app,/APP_VERSION='1\.1\.2'/);assert.equal(core.KEY,'digital-nawatobi-v1');assert.equal(core.fresh().version,1)}]
];
for(const [name,fn] of tests)test(name,fn);
