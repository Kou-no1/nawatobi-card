// Browser release gate. Synthetic records only; no live site or network dependency after Playwright installation.
// Run from repo root: npm install --no-save --no-package-lock playwright@1.55.0; npx playwright install chromium; node tests/browser-release.mjs
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import * as core from '../core.js';
const output='qa-browser/compat';
await mkdir(output,{recursive:true});
const mime={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const root=resolve('.');
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),p=resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
 if(!p.startsWith(root+sep))throw Error('outside root');
 const bytes=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream','cache-control':'no-cache'});res.end(bytes);
 }catch{res.writeHead(404);res.end('not found')}});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const url='http://127.0.0.1:'+server.address().port+'/';
let browser;const results=[],errors=[];
const check=async(name,fn)=>{try{const details=await fn();results.push({name,ok:true,details});console.log('PASS',name)}catch(e){results.push({name,ok:false,error:String(e)});console.error('FAIL',name,e.message)}};
const nav=(p,target)=>p.locator('#nav button[data-page="'+target+'"]').click();
const go=(p,target)=>p.locator('button[data-act="go"][data-page="'+target+'"]').first().click();
const openSettings=p=>p.locator('#head button[data-page="settings"]').click();
const choose=(p,act,v)=>p.locator('button[data-act="'+act+'"][data-value="'+v+'"]').click();
const stored=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),core.KEY);
const fixture=(theme='a',ranked=false)=>{const s=core.fresh(),p=s.profiles[0];p.name='山田名人';for(let i=0;i<10;i++)core.addRecord(s,p.id,core.makeRecord({skill:0,type:'practice',date:'2025-01-'+String(i+1).padStart(2,'0'),value:0}));if(ranked)for(const skill of [0,1])core.addRecord(s,p.id,core.makeRecord({skill,type:'count',date:core.today(),value:3}));p.theme=theme;return s};
async function makePage(width=390,height=844,theme='a',ranked=false){const context=await browser.newContext({viewport:{width,height},acceptDownloads:true,reducedMotion:'reduce'});const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));await context.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))},{key:core.KEY,state:fixture(theme,ranked)});await page.goto(url);await page.locator('#main .home-actions').waitFor();return {page,context}}
async function layout(page,label){const report=await page.evaluate(()=>{
 const root=document.documentElement,main=document.querySelector('#main');
 const boxes=[...main.querySelectorAll('button:not(:disabled)')].filter(b=>!b.closest('.scroll')&&b.getBoundingClientRect().width>0).map(b=>({act:b.dataset.act||'',w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}));
 const overflow=[...main.querySelectorAll('button:not(:disabled),.action-copy,.stampbox,.mode-card,.choice-label,.stat,.medal')].filter(el=>!el.closest('.scroll')&&el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>({class:el.className,act:el.dataset.act||'',text:el.textContent.slice(0,35),client:el.clientWidth,scroll:el.scrollWidth}));
 const outside=[...main.querySelectorAll('*')].filter(e=>!e.closest('.scroll')&&e.getBoundingClientRect().right>innerWidth+2&&e.getBoundingClientRect().width>0).slice(0,12).map(e=>({tag:e.tagName,class:String(e.className),id:e.id,right:e.getBoundingClientRect().right,text:e.textContent.slice(0,40)}));
 const overlaps=[...main.querySelectorAll('ruby[data-nawa-ruby]')].filter(r=>r.querySelector('rt')&&!r.querySelector('rt').textContent.trim()).length;
 return {viewport:innerWidth,doc:root.scrollWidth,overflow,outside,blankRuby:overlaps,rubyCount:main.querySelectorAll('ruby[data-nawa-ruby]').length,smallButtons:boxes.filter(b=>b.h<47.5||b.w<47.5)}
 });
 await page.screenshot({path:output+'/'+label+'.png',fullPage:true});
 assert.ok(report.doc<=report.viewport+2,label+': page horizontal overflow '+JSON.stringify(report));
 assert.equal(report.blankRuby,0,label+': blank ruby');
 if(label.startsWith('text200-'))assert.equal(report.overflow.length,0,label+': overflowing control '+JSON.stringify(report.overflow));
 // Layout warnings deliberately reported, not misrepresented as a complete accessibility pass.
 if(report.overflow.length||report.smallButtons.length)console.warn('LAYOUT_REVIEW',label,JSON.stringify(report));
 return report;
}
// WebKit engine check is not physical iOS Safari/PWA verification.
// Text enlargement changes the root font size (rem-based text), not device/browser zoom.
try{
 browser=await webkit.launch({headless:true});
 for(const [w,h] of [[320,568],[390,844],[844,390]]){
  await check('webkit-layout-'+w+'x'+h,async()=>{
   const {page,context}=await makePage(w,h);const reports={};
   try{
    reports.home=await layout(page,'webkit-home-'+w+'x'+h);
    assert.ok(reports.home.rubyCount>0);
    assert.equal(await page.locator('#head [data-no-ruby] ruby').count(),0);
    await nav(page,'record');reports.record=await layout(page,'webkit-record-'+w+'x'+h);
    await choose(page,'recordType','timed');reports.timed=await layout(page,'webkit-timed-'+w+'x'+h);
    page.once('dialog',d=>d.accept());await nav(page,'home');
    await page.locator('button[data-act="training"][data-mode="timed"]').first().click();reports.practice=await layout(page,'webkit-practice-'+w+'x'+h);
    await nav(page,'ranks');reports.ranks=await layout(page,'webkit-ranks-'+w+'x'+h);
    await nav(page,'growth');reports.growth=await layout(page,'webkit-growth-'+w+'x'+h);
    return reports;
   }finally{await context.close()}
  })
 }
 await check('webkit-save-ruby-preference',async()=>{
  const {page,context}=await makePage(390,844);try{
   await nav(page,'record');await page.locator('#recCount').fill('12');await page.locator('button[data-act="saveManual"]').click();
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).profiles[0].records.some(r=>r.value===12&&r.type==='count'),core.KEY);
   const before=await stored(page);
   await openSettings(page);await page.locator('#rubyEnabled').uncheck();await nav(page,'home');assert.equal(await page.locator('#main ruby[data-nawa-ruby]').count(),0);assert.deepEqual(await stored(page),before);
   await page.reload();await page.locator('#main .home-actions').waitFor();assert.equal(await page.locator('#main ruby[data-nawa-ruby]').count(),0);
   await openSettings(page);await page.locator('#rubyEnabled').check();await nav(page,'home');assert.ok(await page.locator('#main ruby[data-nawa-ruby]').count()>0);assert.deepEqual(await stored(page),before);return {records:before.profiles[0].records.length};
  }finally{await context.close()}
 });
 await browser.close();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 for(const w of [320,390,768]){
  await check('text-200-'+w,async()=>{
   const {page,context}=await makePage(w,844);const reports={};try{
    const before=await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize));
    await page.evaluate(n=>document.documentElement.style.fontSize=(n*2)+'px',before);
    assert.equal(await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)),before*2);
    reports.home=await layout(page,'text200-home-'+w);assert.ok(reports.home.rubyCount>0);
    await nav(page,'record');reports.record=await layout(page,'text200-record-'+w);
    await nav(page,'home');await page.locator('button[data-act="training"][data-mode="timed"]').first().click();reports.practice=await layout(page,'text200-practice-'+w);
    await nav(page,'growth');reports.growth=await layout(page,'text200-growth-'+w);
    return reports;
   }finally{await context.close()}
  })
 }
 await check('compat-page-errors',async()=>assert.deepEqual(errors,[]));
}finally{await browser?.close();await new Promise(ok=>server.close(ok));await writeFile(output+'/report.json',JSON.stringify({results,errors},null,2));}
if(results.some(x=>!x.ok))process.exitCode=1;
