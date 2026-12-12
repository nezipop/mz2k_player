// gamepad_test.js -- an external game controller (Gamepad API) with a mocked pad injected into headless Chrome.
//   Checks: connect / disconnect shown, directions (ten-key / arrows), buttons follow each game's preset (XELA BLADE, LIMIT OVER,
//   リーベル戦記), cross / lr shapes, Start = pause, release when paused / hidden / unplugged, the PC keyboard at the same time, the own button map.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(['/opt/npm-tools/node_modules/playwright','/opt/node-tools/node_modules/playwright'].find(x=>fs.existsSync(x)));
const root=path.join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const ctx=await b.newContext({viewport:{width:900,height:700}});
const INIT=()=>{
  window.__pad={connected:true,index:0,id:'Mock Pad (STANDARD GAMEPAD Vendor: 0000)',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  window.__present=false;navigator.getGamepads=()=>[window.__present?window.__pad:null,null,null,null];
  window.__btn=(i,on)=>{window.__pad.buttons[i]={pressed:on,value:on?1:0}};window.__axes=(x,y)=>{window.__pad.axes=[x,y,0,0]};
  window.__plug=on=>{window.__present=on;window.dispatchEvent(Object.assign(new Event(on?'gamepadconnected':'gamepaddisconnected'),{gamepad:window.__pad}))};
};
await ctx.addInitScript(INIT);
let p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const fresh=async()=>{const c=await b.newContext({viewport:{width:900,height:700}});await c.addInitScript(INIT);p=await c.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(500);await p.evaluate(()=>window.__plug(true))};
let fails=0;const ck=(n,ok,d)=>{console.log((ok?'ok   ':'FAIL ')+n+(d?' ('+d+')':''));if(!ok)fails++};
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(500);
const boot=async f=>{await p.setInputFiles('#file',[f]);await p.waitForTimeout(400);if(await p.isVisible('#dlg'))await p.click('#dlgBtns button');await p.mouse.click(450,300);await p.waitForTimeout(2500)};
// MZ key matrix bits: name -> [row, bit]
const down=()=>p.evaluate(()=>{const out=[];window.MZKEYS.NAMES.forEach((r,ri)=>r.forEach((n,bi)=>{if(n&&(window.mz.keys[ri]>>bi&1))out.push(n)}));return out.sort().join(',')});
const fr=()=>p.waitForTimeout(120);
const set=async(btns,ax)=>{await p.evaluate(([b,a])=>{for(let i=0;i<17;i++)window.__btn(i,b.includes(i));window.__axes(a[0],a[1])},[btns,ax||[0,0]]);await fr()};
await boot(root+'/demo/XELABLADE.d88');
ck('no pad: status says not connected',(await p.textContent('#gpStatus')).includes('未接続'));
await p.evaluate(()=>window.__plug(true));await fr();
ck('connect shown (status)',(await p.textContent('#gpStatus')).includes('Mock Pad'),await p.textContent('#gpStatus'));
ck('connect shown (toast)',(await p.textContent('#toast')).includes('接続'));
// XELA BLADE: num true, wheel, 撃つ = SPACE; every face button fires
await set([14]);ck('XELA: d-pad left = ten-key 4',await down()==='テ4',await down());
await set([12,15]);ck('XELA: d-pad up+right = 8 and 6 (diagonal)',await down()==='テ6,テ8',await down());
await set([],[0.9,-0.9]);ck('XELA: stick up-right = 8 and 6',await down()==='テ6,テ8',await down());
await set([],[0.3,0.3]);ck('XELA: stick inside the dead zone = nothing',await down()==='',await down());
for(const i of [0,1,2,3,5,7]){await set([i]);ck('XELA: button '+i+' = SPACE',await down()==='SPACE',await down())}
await set([0,14]);ck('XELA: fire + left together',await down()==='SPACE,テ4',await down());
// coexists with the PC keyboard
await p.keyboard.down('KeyZ');await fr();ck('PC key Z at the same time',await down()==='SPACE,Z,テ4',await down());
await set([]);ck('pad let go, Z stays',await down()==='Z',await down());await p.keyboard.up('KeyZ');await fr();
// unplug while held
await set([0,15]);await p.evaluate(()=>window.__plug(false));await fr();
ck('unplug releases keys',await down()==='',await down());ck('unplug shown',(await p.textContent('#gpStatus')).includes('未接続'));
await p.evaluate(()=>window.__plug(true));await fr();
// Start = pause; keys not sent while paused; resume sends the held ones again
await set([0]);ck('fire held',await down()==='SPACE');
await set([0,9]);await set([0]);ck('Start pauses (screen shows pause)',await p.evaluate(()=>!document.getElementById('pauseBadge').hidden));
ck('paused: no keys',await down()==='',await down());
await set([0,9]);await set([0]);{const d=await down(),h=await p.evaluate(()=>document.getElementById('pauseBadge').hidden);ck('Start again resumes, held fire sent again',d==='SPACE'&&h,d+' hidden='+h)}
// hidden tab: keys let go
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});await fr();
ck('tab hidden: released',await down()==='',await down());
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))});await fr();
ck('tab back: pad read again',await down()==='SPACE',await down());
await set([]);
// own button map: B = X, Y = none
await p.evaluate(()=>{document.getElementById('foldSet').open=true;document.querySelectorAll('details.sub').forEach(d=>{d.open=true});});
await p.selectOption('#gpMap label:nth-child(2) select','X');await p.selectOption('#gpMap label:nth-child(4) select','-');
await set([1]);ck('own map: B = X',await down()==='X',await down());await set([3]);ck('own map: Y = none',await down()==='',await down());await set([0]);ck('own map: A still SPACE (the game)',await down()==='SPACE',await down());
await p.selectOption('#gpMap label:nth-child(2) select','');await p.selectOption('#gpMap label:nth-child(4) select','');
await set([1]);ck('own map cleared: B = SPACE',await down()==='SPACE',await down());
await set([]);
// a pad that is not "standard": the cross as a hat axis (axes[9]; 1.29 at rest), e.g. Windows + Bluetooth SNES pad
await p.evaluate(()=>{window.__pad.mapping='';window.__pad.axes=[0,0,0,0,0,0,0,0,0,1.2857]});await fr();
const hatv=async v=>{await p.evaluate(v=>{window.__pad.axes[9]=v},v);await fr()};
await hatv(1.2857);ck('hat at rest: nothing',await down()==='',await down());
await hatv(0.7143);ck('hat left = 4',await down()==='テ4',await down());
await hatv(-0.4286);ck('hat right = 6',await down()==='テ6',await down());
await hatv(-1);ck('hat up = 8',await down()==='テ8',await down());
await hatv(-0.1429);ck('hat down-right = 2 and 6',await down()==='テ2,テ6',await down());
await hatv(1.2857);await p.evaluate(()=>{window.__pad.mapping='standard';window.__pad.axes=[0,0,0,0]});
// LIMIT OVER: lr (up / down ignored), A = SPACE (accel), B = X (brake)
await fresh();await boot(root+'/demo/LIMITOVER.d88');
const id=await p.evaluate(()=>window.mz.gameId);console.log('game',id);
ck('LIMIT OVER loaded',id==='g835734b9',id);if(id==='g835734b9'){
  await set([12,14]);ck('LIMIT OVER: up ignored, left = 4',await down()==='テ4',await down());
  await set([0]);ck('LIMIT OVER: A = accelerate (SPACE)',await down()==='SPACE',await down());
  await set([1]);ck('LIMIT OVER: B = brake (X)',await down()==='X',await down());
  await set([7]);ck('LIMIT OVER: R2 = SPACE',await down()==='SPACE',await down());await set([6]);ck('LIMIT OVER: L2 = X',await down()==='X',await down());
  await set([]);
}
await fresh();await boot(root+'/demo/LIEBEL.d88');
const id2=await p.evaluate(()=>window.mz.gameId);console.log('game',id2);
ck('LIEBEL loaded',id2==='g2c333eaf',id2);if(id2==='g2c333eaf'){
  await set([],[0.9,0.8]);ck('リーベル: cross = one direction only',(await down()).split(',').length===1,await down());
  await set([0]);ck('リーベル: A = 決定 (SPACE)',await down()==='SPACE',await down());
  await set([1]);ck('リーベル: B = 取り消し (ten-key 5)',await down()==='テ5',await down());
  await set([]);
}
ck('no page errors',errs.length===0,errs.join(' | '));
console.log(fails?fails+' FAILED':'all ok');await b.close();srv.close();process.exit(fails?1:0)});
