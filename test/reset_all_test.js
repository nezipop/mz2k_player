// reset_all_test.js -- 初期に戻す (2026-12-01): change the settings, open cards, put a disk and a tape in, keep a
//   ROM, a quick state, a written disk and a game's keys; やめる changes nothing; 初期に戻す brings the settings, the
//   drives / tape and the cards back to a first visit, and keeps the rest.  Needs rom/IPL.ROM for the ROM part.
//   node test/reset_all_test.js
'use strict';
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const R=path.join(__dirname,'..'),root=R+'/web';const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];let bad=0;
const check=(name,ok,info)=>{console.log((ok?'OK   ':'FAIL ')+name+(info?' '+info:''));if(!ok)bad++;};
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome',args:['--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1100,height:1400}});
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(800);
const hasRom=fs.existsSync(R+'/rom/IPL.ROM');
if(hasRom){await p.setInputFiles('#file',[R+'/rom/IPL.ROM']);await p.waitForTimeout(400);if(await p.isVisible('#dlg'))await p.click('#dlgBtns button');}
// a game, its keys, a quick state
await p.evaluate(()=>{document.getElementById('foldDemo').open=true;});  // a file opened (the IPL ROM) leaves the start screen and folds the demos
await p.click('[data-demo="demo/XELABLADE.d88"]');await p.waitForTimeout(400);await p.mouse.click(500,300);await p.waitForTimeout(2000);
await p.evaluate(()=>localStorage.setItem('mz2k-pads',JSON.stringify({gtest:{rows:[['SPACE']]}})));
await p.click('#qSave');await p.waitForTimeout(800);
await p.setInputFiles('#file',[R+'/test/hw/VRAMTEST.mzt']);await p.waitForTimeout(400);if(await p.isVisible('#dlg')){const bs=await p.$$('#dlgBtns button');await bs[bs.length-1].click();}
// settings away from the defaults, cards open
await p.click('#foldSet summary');await p.waitForTimeout(200);await p.evaluate(()=>document.querySelectorAll('details.sub').forEach(d=>{d.open=true}));
await p.selectOption('#kb','us');await p.check('#arrowNum');await p.check('#drives4');
await p.evaluate(()=>{const e=document.getElementById('padSize');e.value=112;e.dispatchEvent(new Event('input'));});
await p.selectOption('#monitor','green');await p.waitForTimeout(300);
await p.click('#foldState summary').catch(()=>{});await p.waitForTimeout(300);
const look=()=>p.evaluate(async()=>{const S=window.MZStore;return{set:localStorage.getItem('mzplayer-settings'),fold:localStorage.getItem('mz2k-fold'),pads:localStorage.getItem('mz2k-pads'),
  session:!!(await S.get('session')),ipl:!!(await S.get('rom:ipl')),q:!!(await S.get('state:q')),
  kb:document.getElementById('kb').value,mon:document.getElementById('monitor').value,model:document.getElementById('model').value,arrow:document.getElementById('arrowNum').checked,pad:document.getElementById('padSize').value,
  drive1:document.querySelector('#drives .row .name').textContent,tape:document.getElementById('tapeName').textContent,drives:document.querySelectorAll('#drives .row').length,
  open:[...document.querySelectorAll('details.card.fold')].filter(d=>d.open).map(d=>d.id).join(',')};});
const before=await look();console.log('before',JSON.stringify(before));
// やめる: nothing changes
await p.click('#resetAll');await p.waitForTimeout(300);
check('asks first',await p.isVisible('#dlg'),(await p.textContent('#dlgText')).slice(0,40));
await p.click('#dlgBtns button:text-is("やめる")');await p.waitForTimeout(500);
const same=await look();check('やめる changes nothing',JSON.stringify(same)===JSON.stringify(before));
// 初期に戻す
await p.click('#resetAll');await p.waitForTimeout(300);
await Promise.all([p.waitForNavigation(),p.click('#dlgBtns button:text-is("初期に戻す")')]);await p.waitForTimeout(1200);
const a=await look();console.log('after ',JSON.stringify(a));
check('settings back (kb jis, arrows off, color, MZ-2000, pad 136)',a.kb==='jis'&&!a.arrow&&a.mon==='color'&&a.model==='mz2000'&&a.pad==='136');
check('drives and tape empty, 2 drives',/なし/.test(a.drive1)&&/なし/.test(a.tape)&&a.drives===2&&!a.session,a.drive1+' / '+a.tape);
check('cards closed (the demo strip is open, as at the first visit)',a.open==='foldDemo',a.open);
check('game keys kept',a.pads===before.pads);
check('quick state kept',a.q);
if(hasRom)check('IPL ROM kept',a.ipl);
// the quick state still loads
await p.mouse.click(500,300);await p.waitForTimeout(800);await p.click('#qLoad');await p.waitForTimeout(800);if(await p.isVisible('#dlg'))await p.click('#dlgBtns button:text-is("読み込む")');await p.waitForTimeout(1000);
check('quick state loads after',await p.evaluate(()=>!!window.mz&&/XELA/i.test(document.querySelector('#drives .row .name').textContent)),await p.evaluate(()=>document.querySelector('#drives .row .name').textContent));
check('no errors',!errs.length,errs.join(' | '));
console.log(bad?bad+' FAILED':'RESET ALL OK');await b.close();srv.close();});
