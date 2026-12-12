// speed_sound_test.js -- sound at every speed (headless Chrome, LIEBEL demo, sound on): the machine runs x N as fast as
//   the sound is played, the sound does not run dry, and at x N the samples go through the Stretcher (same pitch).
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW||'/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web');const types={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];let ok=true;
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome',args:['--autoplay-policy=no-user-gesture-required']});
const p=await (await b.newContext({viewport:{width:1100,height:1000}})).newPage();p.on('pageerror',e=>errs.push(String(e)));
await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
await p.setInputFiles('#file',[path.join(root,'demo/LIEBEL.d88')]);await p.waitForTimeout(400);
{const bb=await (await p.$('#screen')).boundingBox();await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);}
await p.waitForTimeout(1500);
const soundOn=await p.evaluate(()=>document.getElementById('sound').classList.contains('on'));   // the button is a speaker picture: 'on' = sound on
if(!soundOn){await p.click('#sound');}
await p.evaluate(()=>{window._n=0;window.mzAudio.onflush=b=>{window._n+=b.length;};});
for(const n of [1,2,4,8,16]){
  await p.selectOption('#speed',String(n));await p.waitForTimeout(800);
  const a=await p.evaluate(()=>({t:window.mz.cpu.t,u:window.mzAudio.under,s:window._n,run:window.mzAudio.running,st:window.mzAudio.stretch&&window.mzAudio.stretch.speed}));
  await p.waitForTimeout(3000);
  const z=await p.evaluate(()=>({t:window.mz.cpu.t,u:window.mzAudio.under,s:window._n,q:window.mzAudio.queued,rate:window.mzAudio.rate}));
  const emu=(z.t-a.t)/4e6, snd=(z.s-a.s)/z.rate, ratio=emu/snd, dry=z.u-a.u;
  const good=a.run&&a.st===n&&Math.abs(ratio/n-1)<0.08&&snd>2.6&&dry<z.rate*0.05;ok=ok&&good;
  console.log(`x${n}: machine ${emu.toFixed(2)} s, sound ${snd.toFixed(2)} s (x${ratio.toFixed(2)}), ran dry ${dry} samples, queued ${z.q} -> ${good?'OK':'NG'}`);
}
console.log((ok&&!errs.length?'speed sound: OK':'speed sound: NG')+' errors: '+(errs.join(' | ')||'none'));await b.close();srv.close()});
