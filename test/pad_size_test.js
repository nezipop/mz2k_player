// pad_size_test.js -- the size of the pad (100-168 px, default 136) and the room left of it (0-48 px, default 0): the slider in the edit bar changes it and the one in
//   設定 follows, a direction still works on a small pad, and the size is kept after a reload.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root=require('path').join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(String(e)));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);await p.click('#oskBtn');
await p.click('[data-demo="demo/XELABLADE.d88"]');await p.waitForTimeout(400);await p.evaluate(()=>scrollTo(0,0));await p.mouse.click(195,200);await p.waitForTimeout(2500);
const w=()=>p.evaluate(()=>Math.round(document.querySelector('#osk .dpad').getBoundingClientRect().width));
console.log('default',await w());
await p.click('#osk .padEdit');await p.waitForTimeout(200);
await p.$eval('#osk .padSz input',el=>{el.value=104;el.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(200);console.log('edit slider 104 ->',await w(), 'settings slider', await p.$eval('#padSize',e=>e.value));

// does a direction still work at the new size?
const r=await p.evaluate(()=>{const d=document.querySelector('#osk .dpad'),bb=d.getBoundingClientRect();const o=(x,y)=>({pointerId:3,bubbles:true,clientX:x,clientY:y});d.dispatchEvent(new PointerEvent('pointerdown',o(bb.left+bb.width/2,bb.top+bb.height*0.1)));const k=window.mz.keys[1];d.dispatchEvent(new PointerEvent('pointerup',o(0,0)));return k});console.log('up on small pad -> keys[1] =',r,'(テ8 = 4)');
// the room left of the pad (0-48 px, default 0): the pad moves right by it, for every shape
const left=()=>p.evaluate(()=>{const e=document.querySelector('#osk .pane.show .dpad, #osk .pane.show .crosspad, #osk .pane.show .lrpad');return Math.round(e.getBoundingClientRect().left)});
const l0=await left();
await p.$$eval('#osk .padSz input',els=>{const el=els[1];el.value=24;el.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(200);
const l1=await left();console.log('left room 0 -> 24: pad left',l0,'->',l1,'settings slider',await p.$eval('#padLeft',e=>e.value),(l1-l0===24?'LEFT OK':'LEFT NG'));
await p.click('#osk .padEdit');
await p.reload();await p.waitForTimeout(600);console.log('after reload',await p.evaluate(()=>getComputedStyle(document.getElementById('osk')).getPropertyValue('--pad')),'left',await p.evaluate(()=>getComputedStyle(document.getElementById('osk')).getPropertyValue('--padL')));
console.log('errors',errs.join(' | ')||'none');await b.close();srv.close()});
