// pad_presets_test.js -- the author's preset of each demo game in a phone-sized headless Chrome (2026-12-05: checked against
//   what each game reads): the "ゲーム" face shows おすすめ, the right pad (wheel / four buttons / left-right) and one button per action,
//   and the buttons press the MZ keys the game reads (row:mask; SPACE = 3:2, Z = 7:4, X = 7:1, P = 6:1, テ5 = 2:20).
const http=require('http'),fs=require('fs'),path=require('path');
const pw=['/opt/node-tools/node_modules/playwright','/opt/npm-tools/node_modules/playwright'].find(x=>fs.existsSync(x))||'playwright';const {chromium}=require(pw);
const root=path.join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};
const GAMES=[
  {sel:'[data-demo="demo/XELABLADE.d88"]',name:'XELA BLADE',id:'gdab811b8',pad:'wheel',keys:{'撃つ':'3:2'},cells:'撃つ 2,0 2x2 | ⏸ 4,0 1x1'},
  {sel:'[data-demo="demo/WIREGATE.d88"]',name:'WIREGATE',id:'gc9d8824f',pad:'wheel',keys:{'撃つ':'3:2'},cells:'撃つ 2,0 2x2 | ⏸ 4,0 1x1'},
  {sel:'[data-demo="demo/LIMITOVER.d88"]',name:'LIMIT OVER',id:'g835734b9',pad:'lr',keys:{'アクセル':'3:2','ブレーキ':'7:1'},cells:'ブレーキ 2,0 1x2 | アクセル 3,0 1x2 | ⏸ 4,0 1x1',vert:'ブレーキ | アクセル'},
  {sel:'[data-demo="demo/LIEBEL.d88"]',name:'リーベル戦記',id:'g2c333eaf',pad:'cross',keys:{'取り消し':'2:20','決定':'3:2'},cells:'⏸ 0,0 1x1 | 取り消し 1,1 2x1 | 決定 3,1 2x1'},
  {sel:'[data-demotape="demo/ZEROLINE.mzt"]',name:'ZEROLINE',id:'g68f1e0eb',pad:'wheel',keys:{'撃つ':'3:2','一掃':'7:1'},cells:'撃つ 2,0 2x2 | 一掃 2,2 2x1 | ⏸ 4,0 1x1'},
  // HAKOYA (MZ-80K: SPACE = 9:2, Z = 6:1, R = 3:2; its four buttons send the digit keys 8 2 4 6 = row 1 bits 3 0 1 2)
  {sel:'[data-demotape="demo/HAKOYA.mzt"]',name:'HAKOYA',id:'g1748e885',pad:'cross',keys:{'決定':'9:2','戻す':'6:1','やり直し':'3:2'},cells:'決定 2,0 2x1 | ⏸ 4,0 1x1 | 戻す 0,1 2x1 | やり直し 2,1 2x1',cross:'1 2 4 8'},
  // STAR FORT (MZ-700: SPACE = 6:10, X = 2:1; the pad sends the cursor keys)
  {sel:'[data-demotape="demo/STARFORT.mzt"]',name:'STAR FORT',id:'g19958433',pad:'wheel',keys:{'撃つ':'6:10','ミサイル':'2:1'},cells:'撃つ 2,0 2x2 | ミサイル 2,2 2x1 | ⏸ 4,0 1x1'},
  // STAR FORT for MZ-80K (SPACE = 9:2, N = 7:4; the pad sends W A S D: dirs)
  {sel:'[data-demotape="demo/STARFORT80K.mzt"]',name:'STAR FORT (MZ-80K)',id:'g8fc36364',pad:'wheel',keys:{'撃つ':'9:2','ミサイル':'7:4'},cells:'撃つ 2,0 2x2 | ミサイル 2,2 2x1 | ⏸ 4,0 1x1',dirs:'W S A D'},
  {sel:'[data-demotape="demo/TANUKI_TUMBLE.mzt"]',name:'TANUKI TUMBLE',id:'g260336d9',pad:'cross',keys:{'蹴る':'2:4','ジャンプ':'3:2'},cells:'⏸ 4,0 1x1 | 蹴る 0,1 2x1 | ジャンプ 2,1 2x1'},
];
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
await p.click('#oskBtn');let first=true;
for(const g of GAMES){
  await p.click(g.sel);await p.waitForTimeout(500);if(await p.isVisible('#dlg'))await p.click('#dlgBtns button');if(first){await p.evaluate(()=>scrollTo(0,0));await p.mouse.click(195,200);first=false;}
  let id=null;for(let i=0;i<25&&id!==g.id;i++){await p.waitForTimeout(800);id=await p.evaluate(()=>window.mz&&window.mz.gameId);}
  ok(id===g.id,g.name+': game id '+id);
  const s=await p.evaluate(()=>({tag:(document.querySelector('#osk .padTag')||{}).textContent,keys:[...document.querySelectorAll('#osk .pane.show .side .k')].map(k=>k.textContent),
    pad:document.querySelector('#osk .crosspad')?'cross':document.querySelector('#osk .lrpad')?'lr':document.querySelector('#osk .dpad')?'wheel':'none'}));
  ok(s.tag==='おすすめ',g.name+': tag '+s.tag);ok(s.pad===g.pad,g.name+': pad '+s.pad);
  const want=g.cells?g.cells.split(' | ').map(x=>x.split(' ')[0]):Object.keys(g.keys).concat('⏸');ok(s.keys.join(' ')===want.join(' '),g.name+': keys '+s.keys.join(' '));
  ok(new Set(s.keys).size===s.keys.length,g.name+': no button twice');
  if(g.cells){
    if(g.vert){const v=await p.evaluate(()=>[...document.querySelectorAll('#osk .pane.show .side .k.vert')].map(k=>k.textContent+(k.scrollWidth<=k.clientWidth+1&&k.scrollHeight<=k.clientHeight+1?'':' (clipped)')).join(' | '));ok(v===g.vert,g.name+': written downwards, not clipped: '+v);}
    const desc=await p.evaluate(()=>[...document.querySelectorAll('#osk .pane.show .side .k')].map(k=>{const c=k.style.gridColumn.match(/(\d+) \/ span (\d+)/),r=k.style.gridRow.match(/(\d+) \/ span (\d+)/);
      return k.textContent+' '+(c[1]-1)+','+(r[1]-1)+' '+c[2]+'x'+r[2]}).join(' | '));ok(desc===g.cells,g.name+': cells '+desc);}
  const got=await p.evaluate(names=>{const out={};for(const n of names){const k=[...document.querySelectorAll('#osk .pane.show .side .k')].find(x=>x.textContent===n);if(!k)continue;
    const o={pointerId:3,bubbles:true},before=Array.from(window.mz.keys);k.dispatchEvent(new PointerEvent('pointerdown',o));const after=Array.from(window.mz.keys);k.dispatchEvent(new PointerEvent('pointerup',o));
    out[n]=after.map((v,r)=>v!==before[r]?r+':'+(v^before[r]).toString(16):null).filter(x=>x).join(',');}return out;},Object.keys(g.keys));
  for(const [n,rm] of Object.entries(g.keys))ok(got[n]===rm,g.name+': '+n+' -> '+got[n]+' (want '+rm+')');
  if(g.dirs){const d=await p.evaluate(()=>{const s=JSON.stringify(window.mzPadPlan());return ['W','S','A','D'].filter(k=>s.includes('"'+k+'"')).join(' ')});ok(d===g.dirs,g.name+': directions '+d+' (want '+g.dirs+')');}
  if(g.cross){const c=await p.evaluate(()=>[...document.querySelectorAll('#osk .crosspad .k')].map(k=>{const o={pointerId:4,bubbles:true},b=window.mz.keys[1];k.dispatchEvent(new PointerEvent('pointerdown',o));const v=window.mz.keys[1]^b;k.dispatchEvent(new PointerEvent('pointerup',o));return v}).sort((a,b)=>a-b).join(' '));
    ok(c===g.cross,g.name+': cross -> '+c+' (want '+g.cross+')');}
}
// the four-button pad of TANUKI TUMBLE sends the ten-key 8 2 4 6 (row 1 bit 2; row 2 bits 2 4 6)
const cs=await p.evaluate(()=>[...document.querySelectorAll('#osk .crosspad .k')].map(k=>{const o={pointerId:4,bubbles:true};k.dispatchEvent(new PointerEvent('pointerdown',o));const v=window.mz.keys[1]+'/'+window.mz.keys[2];k.dispatchEvent(new PointerEvent('pointerup',o));return v}).sort().join(' '));
ok(cs==='0/16 0/4 0/64 4/0','TANUKI TUMBLE: cross -> '+cs);
ok(!errs.length,'errors '+(errs.join(' | ')||'none'));
await b.close();srv.close();console.log(fails?fails+' failed':'all ok');process.exit(fails?1:0)});
