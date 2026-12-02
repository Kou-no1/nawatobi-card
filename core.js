/* Version 1, local-only data and deterministic calculation. No browser globals at import. */
export const KEY='digital-nawatobi-v1', BACKUP=KEY.replace('-v1','-before-restore-v1'), DUR=[30,60,120,180,300], TYPES=['count','timed','streak','practice'];
export const RANK=['初段','二段','三段','四段','五段','六段','七段','八段','九段','名人'];
// Values copied without modification from upstream blob b93ffb5da0eef096cd3f2f5c8ba983c2b08db41a.
export const SK=[
['両足とび','りょうあしとび',[3,5,10,20,30,50,70,100,150,200]],
['かけ足とび','かけあしとび',[3,5,10,20,30,50,70,100,150,200]],
['両足とび（後）','りょうあしとび（うしろ）',[0,3,5,10,15,20,30,50,100,200]],
['かけ足とび（後）','かけあしとび（うしろ）',[0,3,5,10,15,20,30,50,100,200]],
['前ふりとび','まえふりとび',[0,0,3,5,10,15,20,30,50,100]],
['あやとび','あやとび',[0,0,3,5,10,15,20,30,50,100]],
['交差とび','こうさとび',[0,0,3,5,10,15,20,30,50,100]],
['あやとび（後）','あやとび（うしろ）',[0,0,0,3,5,10,15,20,50,100]],
['交差とび（後）','こうさとび（うしろ）',[0,0,0,3,5,10,15,20,50,100]],
['二重とび','にじゅうとび',[0,0,0,0,1,3,5,10,30,50]],
['二重とび（後）','にじゅうとび（うしろ）',[0,0,0,0,0,1,3,5,10,30]],
['あや二重とび','あやにじゅうとび',[0,0,0,0,0,0,1,3,10,30]],
['交差二重とび','こうさにじゅうとび',[0,0,0,0,0,0,1,3,10,30]],
['返し回旋とび','かえしかいせんとび',[0,0,0,0,0,0,0,10,20,30]],
['あや二重とび（後）','あやにじゅうとび（うしろ）',[0,0,0,0,0,0,0,1,5,10]],
['三重とび','さんじゅうとび',[0,0,0,0,0,0,0,0,1,3]]];
export const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export const clone=x=>JSON.parse(JSON.stringify(x));
export const fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const today=()=>fmt(new Date());
export const dayNum=s=>Date.parse(s+'T00:00:00Z')/86400000;
export function dateOK(s,max=today()){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T12:00:00'))&&fmt(new Date(s+'T12:00:00'))===s&&s<=max}
export const profile=(s,pid=s.active)=>s.profiles.find(p=>p.id===pid);
export const newProfile=(name='わたし')=>({id:id(),name,theme:'a',unlocked:false,records:[],earnedMedals:[]});
export function fresh(){let p=newProfile();return{version:1,active:p.id,profiles:[p]}}
export const days=p=>[...new Set(p.records.map(r=>r.date))].sort();
export const medals=p=>{const n=days(p).length;return [10,30,50,100].filter(x=>n>=x||(p.earnedMedals||[]).includes(x)||x===10&&p.unlocked)};
export const ordered=p=>p.records.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at||a.id.localeCompare(b.id));
export const records=(p,s,t='count',d=60)=>ordered(p).filter(r=>r.skill===s&&r.type===t&&(t!=='timed'||r.seconds===d));
export const best=(p,s,t='count',d=60)=>records(p,s,t,d).reduce((max,r)=>max===null?r.value:Math.max(max,r.value),null);
export function rankData(p){const by=Array.from({length:SK.length},()=>[]),bs=Array(SK.length).fill(0);for(const r of ordered(p))if(r.type==='count'){by[r.skill].push(r);bs[r.skill]=Math.max(bs[r.skill],r.value)}return RANK.map((name,j)=>{const cells=SK.map((s,i)=>({i,need:s[2][j],best:bs[i]})).filter(c=>c.need>0),missing=cells.filter(c=>c.best<c.need);return{name,j,cells,missing,achieved:!missing.length,achievedOn:missing.length?null:cells.map(c=>by[c.i].find(r=>r.value>=c.need).date).sort().at(-1)}})}
export function longest(p){let n=0,m=0,prev=-Infinity;for(const d of days(p)){let x=dayNum(d);n=x===prev+1?n+1:1;m=Math.max(n,m);prev=x}return m}
export function dayInfo(p){let map=new Map(),max=new Map();for(const r of ordered(p)){let x=map.get(r.date)||{rows:[],pb:false};x.rows.push(r);if(r.type!=='practice'){let k=r.skill+'-'+r.type+'-'+r.seconds,old=max.get(k);if(old!==undefined&&r.value>old)x.pb=true;max.set(k,Math.max(old??-1,r.value))}map.set(r.date,x)}return map}
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const strID=v=>typeof v==='string'&&v.length>0&&v.length<=256;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function validate(raw,max=today()){
 if(!object(raw)||raw.version!==1)throw Error('未対応のバージョン、または形式です。');
 if(!Array.isArray(raw.profiles)||raw.profiles.length<1||raw.profiles.length>30)throw Error('プロフィールの数が正しくありません。');
 const pids=new Set(),rids=new Set();let count=0;
 for(const p of raw.profiles){if(!object(p)||!strID(p.id)||pids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>24||!['a','b','c'].includes(p.theme)||typeof p.unlocked!=='boolean'||!Array.isArray(p.records)||p.records.length>100000)throw Error('プロフィールの形式またはIDが正しくありません。');pids.add(p.id);count+=p.records.length;if(count>100000)throw Error('記録が多すぎます。');
 for(const r of p.records){if(!object(r)||!strID(r.id)||rids.has(r.id)||!dateOK(r.date,max)||!integer(r.skill,0,SK.length-1)||!TYPES.includes(r.type)||!integer(r.value,0,100000)||!integer(r.at,0,Number.MAX_SAFE_INTEGER)||!integer(r.target,0,100000)||(r.type==='timed'?!DUR.includes(r.seconds):r.seconds!==0))throw Error('日付・回数・記録種別・IDのいずれかが正しくありません。');rids.add(r.id)}
 if(p.earnedMedals!==undefined&&(!Array.isArray(p.earnedMedals)||p.earnedMedals.some(n=>![10,30,50,100].includes(n))||new Set(p.earnedMedals).size!==p.earnedMedals.length))throw Error('記念メダルの形式が正しくありません。');
 if(p.theme!=='a'&&!p.unlocked&&days(p).length<10)throw Error('デザインの状態が正しくありません。');}
 if(!strID(raw.active)||!pids.has(raw.active))throw Error('使用中のプロフィールがありません。');
 const result=clone(raw);for(const p of result.profiles){if(days(p).length>=10)p.unlocked=true;p.earnedMedals=medals(p)}return result;
}
export function parse(raw){if(typeof raw!=='string'||raw.length>30*1024*1024)throw Error('JSONが大きすぎるか、不正です。');let obj;try{obj=JSON.parse(raw)}catch{throw Error('JSONが壊れています。')}return validate(obj)}
export function makeRecord(input){return {id:id(),at:Date.now(),target:0,seconds:0,...input}}
export function addRecord(s,pid,r){const p=profile(s,pid);if(!p||s.active!==pid)throw Error('計測した人と使用中の人が違います。');p.records.push(r);if(days(p).length>=10)p.unlocked=true;p.earnedMedals=medals(p);return s}
export function replaceRecord(s,pid,r){const p=profile(s,pid);if(!p||s.active!==pid)throw Error('入力した人と使用中の人が違います。');const index=p.records.findIndex(x=>x.id===r.id);if(index<0)throw Error('元の記録が見つかりません。');p.records[index]={...r,at:p.records[index].at};if(days(p).length>=10)p.unlocked=true;p.earnedMedals=medals(p);return s}
/* All mutations, including restore, go through this engine. A failed candidate never becomes confirmed data. */
export class StorageEngine{
 constructor({storage=()=>globalThis.localStorage,locks=globalThis.navigator?.locks,now=()=>Date.now()}={}){this.storage=storage;this.locks=locks;this.now=now;this.raw=undefined;this.data=null;this.state='unread';this.reason='';this.pending=null;this.busy=false;this.readable=false;this.load()}
 load(){if(this.busy||this.pending)return false;let raw;try{raw=this.storage().getItem(KEY);this.readable=true}catch{this.readable=false;this.raw=undefined;this.state='safe';this.reason='端末の記録を読み取れません。';return false}this.raw=raw;try{this.data=raw===null?fresh():parse(raw);this.state=raw===null?'new':'ready';this.reason='';return true}catch(e){this.data=null;this.state='safe';this.reason=e.message;return false}}
 get writable(){return ['new','ready'].includes(this.state)&&!this.pending&&!this.busy}
 external(raw){if(raw!==this.raw){this.state='conflict';this.reason='別のタブで記録が変わりました。上書きせず、最新の記録を読み直してください。';return true}return false}
 async locked(fn){if(this.locks?.request)return this.locks.request(KEY+':write',{mode:'exclusive'},fn);return fn()}
 async commit(change,{restore=false}={}){if(this.busy||this.pending)return{ok:false,message:'保存処理中または未保存の変更があります。'};if(!restore&&!this.writable)return{ok:false,message:'安全モードまたは競合中です。'};if(restore&&this.state==='conflict')return{ok:false,message:'最新の記録を読み直してください。'};if(restore&&!this.readable)return{ok:false,message:'元の記録を読み取れないため復元できません。'};let next;try{next=validate(change(clone(this.data)));}catch(e){return{ok:false,message:e.message}}this.pending={next,serialized:JSON.stringify(next),base:this.raw,restore,backupKey:null,attempted:false};return this.retry()}
 async retry(){if(this.busy||!this.pending)return{ok:false,message:'再試行できる変更がありません。'};this.busy=true;const p=this.pending;try{return await this.locked(()=>{const s=this.storage();let actual;try{actual=s.getItem(KEY);this.readable=true}catch{this.readable=false;throw Error('元の記録を読み取れません。')}if(actual===p.serialized&&p.attempted){return this.accept(p)}if(this.state==='conflict'||actual!==p.base){this.state='conflict';throw Error('別のタブで記録が変わりました。未保存データを書き出して、最新を読み直してください。')}validate(p.next);if(JSON.stringify(p.next)!==p.serialized)throw Error('未保存データが変わりました。');if(p.restore&&actual!==null){if(!p.backupKey){let k=BACKUP;if(s.getItem(k)!==null&&s.getItem(k)!==actual)k=BACKUP+'-'+this.now()+'-'+id();p.backupKey=k;}s.setItem(p.backupKey,actual);if(s.getItem(p.backupKey)!==actual)throw Error('復元前の記録を退避できませんでした。');}if(s.getItem(KEY)!==p.base){this.state='conflict';throw Error('保存直前に別タブの変更を検知しました。')}p.attempted=true;s.setItem(KEY,p.serialized);if(s.getItem(KEY)!==p.serialized){this.state='conflict';throw Error('書込み後の確認ができませんでした。')}return this.accept(p)})}catch(e){if(this.state!=='conflict')this.reason='記録を保存できません。元の記録を確認してから再試行してください。';else this.reason=e.message;return{ok:false,message:this.reason,detail:String(e.message)}}finally{this.busy=false}}
 accept(p){this.data=p.next;this.raw=p.serialized;this.readable=true;this.pending=null;this.state='ready';this.reason='';return{ok:true,backupKey:p.backupKey}}
 discard(){if(this.busy)return false;if(this.pending?.attempted){this.state='conflict';this.reason='書込みの結果を確認するため、最新の記録を読み直してください。'}this.pending=null;return true}
}
/* Deterministic trial state. Caller samples a monotonic clock and guards visibility. */
export class Trial{
 constructor(config,now){this.config=Object.freeze({...config});this.phase='prepare';this.prepareAt=now;this.last=now;this.start=null;this.elapsed=0;this.base=0;this.remainder=0;this.manual=null;this.completed=false;this.interrupted=false;this.reason='';this.token=id()}
 get value(){return this.manual??(this.base+this.remainder)}
 get remaining(){return this.phase==='prepare'?Math.max(1,Math.ceil((3000-(this.last-this.prepareAt))/1000)):this.config.mode==='timed'?Math.max(0,Math.ceil((this.config.duration*1000-this.elapsed)/1000)):Math.floor(this.elapsed/1000)}
 tick(now){if(!['prepare','running'].includes(this.phase))return this.phase;if(now-this.last>2000){this.interrupt('計測が中断されました。',now);return this.phase}this.last=now;if(this.phase==='prepare'){if(now-this.prepareAt>=3000){this.phase='running';this.start=now;}return this.phase}this.elapsed=Math.max(0,now-this.start);if(this.config.mode==='timed'&&this.elapsed>=this.config.duration*1000){this.elapsed=this.config.duration*1000;this.phase='result';this.completed=true;}return this.phase}
 stop(now){if(this.phase==='prepare'){this.phase='cancelled';return}if(this.phase!=='running')return;this.tick(now);if(this.phase!=='running')return;this.phase='result';if(this.config.mode==='timed'){this.interrupted=true;this.reason='途中までの練習です。'}else this.completed=this.config.mode==='count'}
 interrupt(reason,now){if(!['prepare','running'].includes(this.phase))return;if(this.phase==='prepare'){this.phase='cancelled';this.reason=reason;return}this.elapsed=Math.max(0,Math.min(this.config.mode==='timed'?this.config.duration*1000:Infinity,now-this.start));this.phase='result';this.completed=false;this.interrupted=true;this.reason=reason;}
 tap(delta,now){this.tick(now);if(this.phase!=='running')return false;this.base=Math.max(0,Math.min(99990,this.base+delta));return true}
 endDigit(n){if(this.phase!=='result'||this.interrupted||!integer(n,0,9))return false;this.remainder=n;this.manual=null;return true}
 edit(n){if(this.phase!=='result'||!integer(n,0,100000))return false;this.manual=n;return true}
 record(date=today()){if(this.phase!=='result')throw Error('結果を確認してください。');const c=this.config,type=this.interrupted?'practice':c.mode==='count'&&this.completed?'count':c.mode==='timed'&&this.completed?'timed':'practice';return makeRecord({date,skill:c.skill,type,value:type==='practice'?0:this.value,seconds:type==='timed'?c.duration:0,target:c.target||0})}
}
