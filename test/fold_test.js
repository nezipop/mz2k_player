// fold_test.js -- the page in a phone-sized headless Chrome: ステート・ROM・設定・使い方 start folded (and are kept as
//   left), quick save / load from the folded heading, 2 drives (4 with the setting), the 使い方 button opens the help.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root=require('path').join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
const st=()=>p.evaluate(()=>({open:[...document.querySelectorAll('details.card.fold')].map(d=>d.id+':'+(d.open?'open':'closed')).join(' '),drives:document.querySelectorAll('#drives .row').length,qLoad:document.getElementById('qLoad').disabled}));
console.log('start',JSON.stringify(await st()));
await p.click('[data-demo="demo/XELABLADE.d88"]');await p.waitForTimeout(400);await p.mouse.click(195,200);await p.waitForTimeout(2500);
await p.click('#qSave');await p.waitForTimeout(800);console.log('after quick save',JSON.stringify(await st()));
await p.click('#qLoad');await p.waitForTimeout(300);console.log('quick load asks:',await p.evaluate(()=>!document.getElementById('dlg').hidden));await p.click('#dlgBtns button:text-is("読み込む")');await p.waitForTimeout(800);
await p.click('#foldSet summary');await p.waitForTimeout(200);await p.evaluate(()=>document.querySelectorAll('details.sub').forEach(d=>{d.open=true}));await p.check('#drives4');await p.waitForTimeout(200);console.log('settings open + 4 drives',JSON.stringify(await st()));
await p.uncheck('#drives4');await p.waitForTimeout(200);
await p.click('#helpBtn');await p.waitForTimeout(800);console.log('help',JSON.stringify(await st()), await p.evaluate(()=>Math.round(document.getElementById('help').getBoundingClientRect().top)));
await p.reload();await p.waitForTimeout(600);console.log('after reload',JSON.stringify(await st()));
await p.evaluate(()=>{localStorage.removeItem('mz2k-fold')});await p.reload();await p.waitForTimeout(600);

console.log('errors',errs.join(' | ')||'none');await b.close();srv.close()});
