// pad_test.js -- the per-game keys of the "ゲーム" pane in a phone-sized headless Chrome: the author's preset (XELA BLADE,
//   リーベル戦記, WIREGATE, LIMIT OVER with the left / right pad), editing (a button added), switching games, kept after a reload, and the added button pressing the MZ key.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root=require('path').join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
const boot=async f=>{await p.setInputFiles('#file',[f]);await p.waitForTimeout(400);if(await p.isVisible('#dlg'))await p.click('#dlgBtns button');await p.mouse.click(195,200);await p.waitForTimeout(2500)};
const info=async()=>p.evaluate(()=>({id:window.mz&&window.mz.gameId,hint:(document.querySelector('#osk .padTag')||{}).textContent+' / '+((document.querySelector('#osk .hint')||{}).textContent||'(no hint)'),keys:[...document.querySelectorAll('#osk .pane.show .side .k')].map(k=>k.textContent).join(' ')}));
await p.click('#oskBtn');
await boot(root+'/demo/XELABLADE.d88');console.log('XELA',JSON.stringify(await info()));
await p.click('#osk .padEdit');await p.waitForTimeout(200);console.log('edit',JSON.stringify(await info()));
await p.click('#osk .side .k.plus');await p.waitForTimeout(200);
await p.click('#padPick .grid button:text-is("Z")');await p.fill('#padPick input','ボム');await p.click('#padPick .btns button:text-is("決める")');await p.waitForTimeout(200);
await p.click('#osk .padEdit');await p.waitForTimeout(200);console.log('after',JSON.stringify(await info()));
await p.screenshot({path:'/tmp/pad_xela.png',fullPage:false});
await p.evaluate(()=>{document.getElementById('foldDemo').open=true});await p.click('[data-demo="demo/LIEBEL.d88"]');await p.waitForTimeout(2500);console.log('LIEBEL',JSON.stringify(await info()));
await p.evaluate(()=>{document.getElementById('foldDemo').open=true});await p.click('[data-demo="demo/WIREGATE.d88"]');await p.waitForTimeout(2500);console.log('WIRE',JSON.stringify(await info()));
await p.reload();await p.waitForTimeout(600);await p.click('#oskBtn');await p.evaluate(()=>{document.getElementById('foldDemo').open=true});await p.click('[data-demo="demo/XELABLADE.d88"]');await p.waitForTimeout(400);await p.mouse.click(195,200);await p.waitForTimeout(3000);console.log('XELA again',JSON.stringify(await info()));
// press a pad key and see the MZ key
const r=await p.evaluate(()=>{const k=[...document.querySelectorAll('#osk .pane.show .side .k')].find(x=>x.textContent==='ボム');const o={pointerId:1,bubbles:true};k.dispatchEvent(new PointerEvent('pointerdown',o));const v=window.mz.keys[7];k.dispatchEvent(new PointerEvent('pointerup',o));return v});console.log('ボム -> keys[7] =',r,'(Z = 4)');
await p.evaluate(()=>{document.getElementById('foldDemo').open=true});await p.click('[data-demo="demo/LIEBEL.d88"]');await p.waitForTimeout(2500);await p.screenshot({path:'/tmp/pad_cross.png'});
const cross=await p.evaluate(()=>{const out=[];for(const b of document.querySelectorAll('#osk .crosspad .k')){const o={pointerId:4,bubbles:true};b.dispatchEvent(new PointerEvent('pointerdown',o));out.push(b.textContent+' '+window.mz.keys[1]+'/'+window.mz.keys[2]);b.dispatchEvent(new PointerEvent('pointerup',o));}return out.join(', ');});console.log('LIEBEL cross:',cross,'(テ8 = 1/4… row1 bit2; テ2,4,6 = row2 4,16,64)');
await p.evaluate(()=>{document.getElementById('foldDemo').open=true});await p.click('[data-demo="demo/LIMITOVER.d88"]');await p.waitForTimeout(2500);console.log('LIMIT',JSON.stringify(await info()));
const lr=await p.evaluate(()=>{const out=[];for(const b of document.querySelectorAll('#osk .lrpad .k')){const o={pointerId:2,bubbles:true};b.dispatchEvent(new PointerEvent('pointerdown',o));out.push(b.textContent+' row2='+window.mz.keys[2]);b.dispatchEvent(new PointerEvent('pointerup',o));}return out.join(', ')+(document.querySelector('#osk .dpad')?' (wheel too!)':' (no wheel)');});console.log('LIMIT pad:',lr,'(4 = 16, 6 = 64)');
await p.screenshot({path:'/tmp/pad_limit.png'});
console.log('errors',errs.join(' | ')||'none');await b.close();srv.close()});
