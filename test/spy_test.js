// spy_test.js -- SPY 0011 (CHAMPION SOFT, a BASIC program for MZ-1Z002 reaching E394h) in headless Chrome.  Its CONSOLE C80
//   makes BASIC clear D000h-DFFFh with the text window open: D800h-DFFFh must be the window too (not RAM), or the program
//   text there is wiped ("Error 1 in 30113").  testsw/SPY0011.mzt was made from the user's EmuZ-2200 state (.mze, after LOAD).
//   Needs rom/BASIC_1Z002.mzt and testsw/SPY0011.mzt (not in the repository).
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW||'/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web'),top=path.join(__dirname,'..');const types={'.html':'text/html','.js':'text/javascript'};
const basic=path.join(top,'rom/BASIC_1Z002.mzt'),cas=path.join(top,'testsw/SPY0011.mzt');
if(!fs.existsSync(basic)||!fs.existsSync(cas)){console.log('skip (no rom/BASIC_1Z002.mzt or testsw/SPY0011.mzt)');process.exit(0);}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const p=await (await b.newContext({viewport:{width:1100,height:1000}})).newPage();
p.on('pageerror',e=>errs.push(String(e)));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
await p.selectOption('#model','mz2200');await p.waitForTimeout(300);
await p.setInputFiles('#file',[basic,cas]);await p.waitForTimeout(800);
const tapes=await p.textContent('#tapeName');console.log('tape',JSON.stringify(tapes));
const scr=()=>p.evaluate(()=>{const v=window.mz.txt,o=[];for(let y=0;y<25;y++){let s='';for(let x=0;x<40;x++){const c=v[y*40+x];s+=c>=32&&c<127?String.fromCharCode(c):' '}o.push(s.trimEnd())}return o.filter(s=>s).join(' / ')});
{const bb=await (await p.$('#screen')).boundingBox();await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);}
await p.selectOption('#speed','16');
for(let i=0;i<60&&!/Ready/.test(await scr());i++)await p.waitForTimeout(500);
console.log('basic:',await scr());
await p.keyboard.type('LOAD',{delay:80});await p.keyboard.down('Enter');await p.waitForTimeout(150);await p.keyboard.up('Enter');
for(let i=0;i<60&&!/SPY 0011[\s\S]*Ready/.test(await scr());i++)await p.waitForTimeout(500);
console.log('loaded:',await scr());
await p.keyboard.type('RUN',{delay:80});await p.keyboard.down('Enter');await p.waitForTimeout(150);await p.keyboard.up('Enter');await p.waitForTimeout(15000);
await p.screenshot({path:'/tmp/spy_run.png',clip:await (await p.$('#screen')).boundingBox()});
const r=await scr();console.log('run:',r);console.log((/ADVENTURE[\s\S]*STORY/.test(r)&&!/Error/.test(r)&&!errs.length?'spy: OK':'spy: NG')+' errors: '+(errs.join(' | ')||'none'));
await b.close();srv.close()});
