// Browser release gate. Synthetic records only; no live site or network dependency after Playwright installation.
// Run from repo root: npm install --no-save --no-package-lock playwright@1.55.0; npx playwright install chromium; node tests/browser-release.mjs
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import * as core from '../core.js';
const output='qa-browser';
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
async function makePage(width=390,height=844,theme='a',ranked=false){const context=await browser.newContext({viewport:{width,height},acceptDownloads:true});const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));await context.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))},{key:core.KEY,state:fixture(theme,ranked)});await page.goto(url);await page.locator('#main .home-actions').waitFor();return {page,context}}
async function layout(page,label){const report=await page.evaluate(()=>{
 const root=document.documentElement,main=document.querySelector('#main');
 const boxes=[...main.querySelectorAll('button:not(:disabled)')].filter(b=>!b.closest('.scroll')&&b.getBoundingClientRect().width>0).map(b=>({act:b.dataset.act||'',w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}));
 const overflow=[...main.querySelectorAll('button:not(:disabled),.action-copy,.stampbox,.mode-card,.choice-label')].filter(el=>!el.closest('.scroll')&&el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>({class:el.className,act:el.dataset.act||'',text:el.textContent.slice(0,35),client:el.clientWidth,scroll:el.scrollWidth}));
 const outside=[...main.querySelectorAll('*')].filter(e=>!e.closest('.scroll')&&e.getBoundingClientRect().right>innerWidth+2&&e.getBoundingClientRect().width>0).slice(0,12).map(e=>({tag:e.tagName,class:String(e.className),id:e.id,right:e.getBoundingClientRect().right,text:e.textContent.slice(0,40)}));
 const overlaps=[...main.querySelectorAll('ruby[data-nawa-ruby]')].filter(r=>r.querySelector('rt')&&!r.querySelector('rt').textContent.trim()).length;
 return {viewport:innerWidth,doc:root.scrollWidth,overflow,outside,blankRuby:overlaps,rubyCount:main.querySelectorAll('ruby[data-nawa-ruby]').length,smallButtons:boxes.filter(b=>b.h<47.5||b.w<47.5)}
 });
 await page.screenshot({path:output+'/'+label+'.png',fullPage:true});
 assert.ok(report.doc<=report.viewport+2,label+': page horizontal overflow '+JSON.stringify(report));
 assert.equal(report.blankRuby,0,label+': blank ruby');
 // Layout warnings deliberately reported, not misrepresented as a complete accessibility pass.
 if(report.overflow.length||report.smallButtons.length)console.warn('LAYOUT_REVIEW',label,JSON.stringify(report));
 return report;
}
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 for(const [w,h] of [[320,568],[375,667],[390,844],[768,1024],[1024,768],[1440,900],[844,390]]){
  await check('layout-'+w+'x'+h,async()=>{
   const {page,context}=await makePage(w,h);const reports={};try{
    reports.home=await layout(page,'home-'+w+'x'+h);
    assert.ok(reports.home.rubyCount>0,'ruby missing');
    assert.equal(await page.locator('#head [data-no-ruby]').textContent(),'山田名人');
    assert.equal(await page.locator('#head [data-no-ruby] ruby').count(),0);
    await nav(page,'record');reports.record=await layout(page,'record-'+w+'x'+h);
    await choose(page,'recordType','timed');reports.timedRecord=await layout(page,'record-timed-'+w+'x'+h);
    // This page has a dirty draft. Confirm discard only within the synthetic test.
    page.once('dialog',d=>d.accept());await nav(page,'home');
    await page.locator('button[data-act="training"][data-mode="timed"]').first().click();reports.practice=await layout(page,'practice-'+w+'x'+h);
    await nav(page,'ranks');reports.ranks=await layout(page,'ranks-'+w+'x'+h);
    await nav(page,'growth');reports.growth=await layout(page,'growth-'+w+'x'+h);
    await nav(page,'videos');reports.videos=await layout(page,'videos-'+w+'x'+h);
    return reports;
   }finally{await context.close()}
  })
 }
 for(const theme of ['b','c'])await check('theme-'+theme,async()=>{const {page,context}=await makePage(390,844,theme,true);try{assert.equal(await page.locator('html').getAttribute('data-theme'),theme);const r=await layout(page,'theme-'+theme);await page.locator('button[data-act="award"]').first().click();assert.equal(await page.locator('.certificate [data-no-ruby]').textContent(),'山田名人');const cert=await layout(page,'certificate-'+theme);return {r,cert}}finally{await context.close()}});
 await check('save-ruby-toggle-backup-and-offline',async()=>{const {page,context}=await makePage(390,844);try{
  await nav(page,'record');await page.locator('#recCount').fill('12');await page.locator('button[data-act="saveManual"]').click();
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).profiles[0].records.some(r=>r.value===12&&r.type==='count'),core.KEY);
  const before=await stored(page);await openSettings(page);await page.locator('#rubyEnabled').uncheck();await nav(page,'home');
  assert.equal(await page.locator('#main ruby[data-nawa-ruby]').count(),0);
  assert.deepEqual(await stored(page),before);
  await page.reload();await page.locator('#main .home-actions').waitFor();assert.equal(await page.locator('#main ruby[data-nawa-ruby]').count(),0);
  await openSettings(page);await page.locator('#rubyEnabled').check();await nav(page,'home');assert.ok(await page.locator('#main ruby[data-nawa-ruby]').count()>0);
  assert.deepEqual(await stored(page),before);await openSettings(page);const dl=page.waitForEvent('download');await page.locator('button[data-act="exportData"]').click();const download=await dl;await download.saveAs(output+'/synthetic-backup.json');assert.deepEqual(JSON.parse(await readFile(output+'/synthetic-backup.json','utf8')),before);
  await nav(page,'home');await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});await context.setOffline(true);await page.reload();await page.locator('#main .home-actions').waitFor();assert.ok(await page.locator('#main ruby[data-nawa-ruby]').count()>0);assert.deepEqual(await stored(page),before);
  await context.setOffline(false);return {records:before.profiles[0].records.length,offline:true};
 }finally{await context.close()}});
 await check('count-trial-and-certificate-download',async()=>{const {page,context}=await makePage(390,844,'a',true);try{
  await page.locator('button[data-act="training"][data-mode="count"]').first().click();await page.locator('button[data-act="start"]').click();
  await page.locator('button[data-act="tap"][data-n="10"]').waitFor({timeout:10000});await page.locator('button[data-act="tap"][data-n="10"]').click();await page.locator('button[data-act="stop"]').click();
  await page.locator('button[data-act="saveTrial"]').waitFor();await page.locator('button[data-act="remainder"][data-n="2"]').click();await page.locator('button[data-act="saveTrial"]').click();
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).profiles[0].records.some(r=>r.value===12&&r.type==='count'),core.KEY);
  await nav(page,'home');await page.locator('button[data-act="award"]').first().click();const dl=page.waitForEvent('download');await page.locator('button[data-act="saveAward"]').click();const d=await dl;await d.saveAs(output+'/synthetic-award.png');const png=await readFile(output+'/synthetic-award.png');assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),760);return {count:12,png:[1200,760]};
 }finally{await context.close()}});
 await check('page-errors',async()=>assert.deepEqual(errors,[]));
}finally{await browser?.close();await new Promise(ok=>server.close(ok));await writeFile(output+'/report.json',JSON.stringify({results,errors},null,2));}
if(results.some(x=>!x.ok))process.exitCode=1;
