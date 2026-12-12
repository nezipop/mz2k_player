// reset_test.js -- the リセット… button (phone-sized headless Chrome): it asks first; outside the window or やめる does nothing,
//   IPL goes back to the IPL keeping the memory, 電源 starts again from nothing, 全排出+電源 also takes every disk and tape out.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW||'/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const p=await (await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})).newPage();
p.on('pageerror',e=>errs.push(String(e)));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
await p.click('[data-demo="demo/XELABLADE.d88"]');await p.waitForTimeout(1200);{const bb=await (await p.$('#screen')).boundingBox();await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);}await p.waitForTimeout(3000);
const st=()=>p.evaluate(()=>({t:Math.round(window.mz.cpu.t/4e5)/10,ipl:window.mz.iplMode,mark:window.mz.ram[0xF000],dlg:!document.getElementById('dlg').hidden}));
await p.evaluate(()=>{window.mz.ram[0xF000]=0x5A});   // a mark in the upper half of the memory (kept by an IPL reset)
const resetBtn=async()=>{if(!(await p.isVisible('#resetBtn')))await p.click('#moreBtn');await p.click('#resetBtn')};   // (on a phone リセット… is behind …)
console.log('running',JSON.stringify(await st()));
await resetBtn();await p.waitForTimeout(300);console.log('asked',JSON.stringify(await st()));
await p.screenshot({path:'/tmp/reset_dlg.png'});
await p.mouse.click(10,10);await p.waitForTimeout(300);console.log('outside -> nothing',JSON.stringify(await st()));
await resetBtn();await p.waitForTimeout(300);await p.click('#dlgBtns button:text-is("IPL")');await p.waitForTimeout(50);console.log('IPL reset (mark kept)',JSON.stringify(await st()));
await p.waitForTimeout(2500);
await resetBtn();await p.waitForTimeout(300);await p.click('#dlgBtns button:text-is("電源")');await p.waitForTimeout(50);console.log('power (time from 0, mark gone)',JSON.stringify(await st()));
await p.waitForTimeout(1500);
await resetBtn();await p.waitForTimeout(300);await p.click('#dlgBtns button:text-is("全排出+電源")');await p.waitForTimeout(300);
console.log('clean (disks out, time from 0)',JSON.stringify(await st()),'disks',await p.evaluate(()=>window.mz.fdc.disks.map(d=>!!d)),'tape rows',await p.evaluate(()=>document.getElementById('tapeOut')?.disabled));
console.log('errors',errs.join(' | ')||'none');await b.close();srv.close()});
