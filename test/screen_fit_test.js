// screen_fit_test.js -- the screen and the button row under it fit in a notebook's window (1366x640 ... 1920x950; a mouse);
//   a phone (no mouse): the screen itself fits the window's height, never under 320 px wide
'use strict';
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require(process.env.PW||'/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d);});});
let bad=0;
srv.listen(0,async()=>{const port=srv.address().port;const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});
 for(const [w,h,m] of [[1366,640],[1536,730],[1440,790],[1920,950],[390,760,1],[844,360,1]]){
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:!!m,hasTouch:!!m}),p=await ctx.newPage();await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(800);
  const r=await p.evaluate(()=>{const c=document.getElementById('screen').getBoundingClientRect(),bar=document.getElementById('pause').getBoundingClientRect();return {cw:Math.round(c.width),ch:Math.round(c.height),barBottom:Math.round(bar.bottom),vh:innerHeight,osk:document.getElementById('osk').classList.contains('show')}});
  const good=m?(r.ch<=r.vh+1&&r.cw>=319):r.barBottom<=r.vh;if(!good)bad++;console.log((good?'ok   ':'FAIL ')+w+'x'+h+(m?' (phone)':'')+': screen '+r.cw+'x'+r.ch+', the button row ends at '+r.barBottom+' of '+r.vh);await ctx.close();}
 console.log(bad?'SCREEN FIT: '+bad+' FAILED':'SCREEN FIT OK');await b.close();srv.close();process.exit(bad?1:0);});
