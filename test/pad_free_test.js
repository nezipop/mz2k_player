// pad_free_test.js -- the free keys of the "ゲーム" pane: size (width and height in cells), drag to move, delete, put back; an older rows profile still reads.
//   (phone-sized headless Chrome, XELA BLADE, starting from a player's own profile kept in the older rows form; 元に戻す = the author's preset).  Saves /tmp/pad_free.png.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(['/opt/npm-tools/node_modules/playwright','/opt/node-tools/node_modules/playwright'].find(x=>fs.existsSync(x)));
const root=require('path').join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
const boot=async f=>{await p.setInputFiles('#file',[f]);await p.waitForTimeout(400);if(await p.isVisible('#dlg'))await p.click('#dlgBtns button');await p.mouse.click(195,200);await p.waitForTimeout(2500)};
const info=async()=>p.evaluate(()=>({id:window.mz&&window.mz.gameId,hint:(document.querySelector('#osk .padTag')||{}).textContent+' / '+((document.querySelector('#osk .hint')||{}).textContent||'(no hint)'),keys:[...document.querySelectorAll('#osk .pane.show .side .k')].map(k=>k.textContent).join(' ')}));
await p.evaluate(()=>localStorage.setItem('mz2k-pads',JSON.stringify({gdab811b8:{num:true,rows:[[{k:'SPACE',l:'撃つ',w:2},{k:'CR',l:'撃つ'}],[{k:'P',l:'ポーズ'}]]}})));
await p.click('#oskBtn');
await boot(root+'/demo/XELABLADE.d88');
let fails=0;const ck=(n,ok,d)=>{console.log((ok?'ok   ':'FAIL ')+n+(d?' ('+d+')':''));if(!ok)fails++};
const box=()=>p.evaluate(()=>[...document.querySelectorAll('#osk .pane.show .side .k:not(.plus)')].map(k=>({t:k.textContent,c:k.style.gridColumn,r:k.style.gridRow})));
const prof=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mz2k-pads')||'{}').gdab811b8);
await p.click('#osk .padEdit');await p.waitForTimeout(200);
// 1 a free cell: add a key, then make it 2 wide and 2 high
await p.click('#osk .side .k.plus');await p.waitForTimeout(150);
await p.click('#padPick .grid button:text-is("Z")');
await p.click('#padPick .sz:nth-child(1) button:text-is("＋")');await p.click('#padPick .sz:nth-child(2) button:text-is("＋")');
await p.click('#padPick .btns button:text-is("決める")');await p.waitForTimeout(200);
let pr=await prof();let z=pr.keys.find(k=>k.k==='Z');ck('added Z is 2 x 2',z&&z.w===2&&z.h===2,JSON.stringify(z));
ck('the old rows profile became keys (no rows)',!pr.rows&&pr.keys.length>=4);
// 2 a tap (real mouse down + up on the same place) opens the picker; the size buttons that would not fit are dimmed
const center=async sel=>p.evaluate(sel=>{const k=[...document.querySelectorAll('#osk .side .k:not(.plus)')].find(x=>x.textContent===sel)||document.querySelector('#osk .side .k:not(.plus)');const r=k.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}},sel||'');
const tap=async t=>{const c=await center(t);await p.mouse.move(c.x,c.y);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(150)};
await tap('Z');
ck('tap on a key opens the picker',await p.isVisible('#padPick'));
const dis=await p.evaluate(()=>[...document.querySelectorAll('#padPick .sz')].map(d=>[...d.querySelectorAll('button')].map(b=>b.disabled)));
console.log('size buttons disabled (−,＋) for width / height',JSON.stringify(dis));
ck('Z (column 0, row 2, 2 x 2): wider is possible, higher is not (it is at the bottom)',dis[0][1]===false&&dis[1][1]===true,JSON.stringify(dis));
// 3 delete it
await p.click('#padPick .btns button:text-is("このボタンを消す")');await p.waitForTimeout(200);
pr=await prof();ck('deleted',!pr.keys.some(k=>k.k==='Z'));
// 4 drag the ポーズ key one cell down: real pointer events through the page
const pos=await p.evaluate(()=>{const k=[...document.querySelectorAll('#osk .side .k:not(.plus)')].find(x=>x.textContent==='ポーズ');const r=k.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,r:k.style.gridRow}});
await p.mouse.move(pos.x,pos.y);await p.mouse.down();await p.mouse.move(pos.x,pos.y+30,{steps:4});await p.mouse.move(pos.x,pos.y+54,{steps:4});await p.mouse.up();await p.waitForTimeout(250);
pr=await prof();const po=pr.keys.find(k=>k.l==='ポーズ');ck('dragged one row down (row 1 -> 2)',po&&po.r===2,JSON.stringify(po));
await p.screenshot({path:'/tmp/pad_free.png'});
// 5 all keys away: nothing is left, nothing breaks
for(let i=0;i<12&&(await box()).length;i++){await tap('');if(await p.isVisible('#padPick'))await p.click('#padPick .btns button:text-is("このボタンを消す")');await p.waitForTimeout(100)}
ck('all keys can be taken away',(await box()).length===0,JSON.stringify(await box()));
await p.click('#osk .padEdit');await p.waitForTimeout(200);
ck('and the game pane still works with no keys',await p.isVisible('#osk .pane.show'));
// 6 put back
await p.click('#osk .padEdit');await p.click('#osk .padbar button:text-is("元に戻す")');await p.waitForTimeout(200);
ck('元に戻す: the keys of the preset again',(await box()).map(k=>k.t).join(' ')==='撃つ ⏸',(await box()).map(k=>k.t).join(' '));
ck('errors none',!errs.length,errs.join(' | '));
console.log(fails?'PAD FREE FAILED':'PAD FREE OK');await b.close();srv.close();process.exit(fails?1:0)});
