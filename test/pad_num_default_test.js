// pad_num_default_test.js -- the on-screen pad's cross sends the ten-key 8 2 4 6 by default (2026-12-06, the user's choice), apart from the
//   PC keyboard's arrow setting (arrowNum, still off by default); the player can turn it off in 設定 and that is kept.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];let bad=0;const ok=(n,c,x)=>{console.log((c?'ok  ':'FAIL')+' '+n+(x!==undefined?' ('+x+')':''));if(!c)bad++};
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});const p=await(await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage();
p.on('pageerror',e=>errs.push(String(e)));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
const st=()=>p.evaluate(()=>({pad:document.getElementById('padNum').checked,arrow:document.getElementById('arrowNum').checked}));
let s=await st();ok('default: pad = ten-key, PC arrows untouched',s.pad===true&&s.arrow===false,JSON.stringify(s));
await p.evaluate(()=>{const c=document.getElementById('padNum');c.click()});await p.waitForTimeout(200);
await p.reload();await p.waitForTimeout(600);s=await st();ok('turned off: kept after reload',s.pad===false&&s.arrow===false,JSON.stringify(s));
ok('no page errors',!errs.length,errs.join('|'));console.log(bad?'FAILED':'all ok');await b.close();srv.close();process.exit(bad?1:0)});
