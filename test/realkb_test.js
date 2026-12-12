// the 実機 face: every key of the real MZ-2000 layout is there and inside the window
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0].replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d);}});});
srv.listen(0,async()=>{const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});let bad=[];
const p=await (await b.newContext({viewport:{width:1366,height:768}})).newPage();await p.goto(`http://127.0.0.1:${srv.address().port}/`);await p.waitForTimeout(500);
await p.click('#oskBtn');await p.click('#osk .tabs button:has-text("実機")');await p.waitForTimeout(400);
const r=await p.evaluate(()=>{const ks=[...document.querySelectorAll('.realKb .k')];const w=innerWidth,h=innerHeight;
 return {n:ks.length,out:ks.filter(k=>{const e=k.getBoundingClientRect();return e.left<0||e.right>w||e.bottom>h||e.width<10}).length,imgs:[...document.querySelectorAll('.realKb img')].filter(i=>!i.src.startsWith('data:')).length}});
console.log(r);if(r.n!==88)bad.push('key count '+r.n);if(r.out)bad.push('keys outside/too small '+r.out);if(r.imgs)bad.push('glyphs not drawn '+r.imgs);
console.log(bad.length?'NG '+bad:'all OK');await b.close();srv.close();process.exit(bad.length?1:0);});
