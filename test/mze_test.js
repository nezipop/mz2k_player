// mze_test.js -- EmuZ-2000 TF-Edition states (.mze) through ファイルを開く (headless Chrome): each comes back at BASIC's Ready, and RUN
//   starts the program.  testsw/BlackOnion.mze (80 columns) and testsw/SPY0011.mze (40), the user's files (not in the repository).
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require(process.env.PW||'/opt/npm-tools/node_modules/playwright');
const root=path.join(__dirname,'..','web'),top=path.join(__dirname,'..');const types={'.html':'text/html','.js':'text/javascript'};
const cases=[['testsw/BlackOnion.mze',/LIFE[\s\S]*FLOOR/,0x20],['testsw/SPY0011.mze',/ADVENTURE[\s\S]*STORY/,0]].filter(c=>fs.existsSync(path.join(top,c[0])));
if(!cases.length){console.log('skip (no testsw/*.mze)');process.exit(0);}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})});
srv.listen(0,async()=>{const port=srv.address().port,errs=[];let ok=true;
const b=await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});
for(const [file,want,w80] of cases){
  const p=await (await b.newContext({viewport:{width:1100,height:1000}})).newPage();p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`);await p.waitForTimeout(600);
  await p.selectOption('#model','mz80b');await p.waitForTimeout(200);   // a .mze switches an MZ-80B to MZ-2200
  await p.setInputFiles('#file',[path.join(top,file)]);await p.waitForTimeout(500);
  {const bb=await (await p.$('#screen')).boundingBox();await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);}
  await p.waitForTimeout(1500);
  const st=await p.evaluate(()=>{const m=window.mz,v=m.txt;let s='';for(let i=0;i<2000;i++){const c=v[i];s+=c>=32&&c<127?String.fromCharCode(c):' '}return {model:m.model,e8:m.e8,pc:m.cpu.pc,sp:m.cpu.sp,s:s.replace(/ +/g,' ')}});
  const ready=/Ready\s*$/.test(st.s)&&st.model==='mz2200'&&(st.e8&0x20)===w80;
  await p.keyboard.type('RUN',{delay:120});await p.keyboard.down('Enter');await p.waitForTimeout(150);await p.keyboard.up('Enter');await p.waitForTimeout(12000);
  const r=await p.evaluate(()=>{const v=window.mz.txt;let s='';for(let i=0;i<2000;i++){const c=v[i];s+=c>=32&&c<127?String.fromCharCode(c):' '}return s.replace(/ +/g,' ')});
  const good=ready&&want.test(r);ok=ok&&good;
  console.log(file,'model',st.model,'e8',st.e8.toString(16),'pc',st.pc.toString(16),'sp',st.sp.toString(16),'ready',ready,'| RUN:',r.slice(0,60),good?'OK':'NG');
  await p.close();
}
console.log((ok&&!errs.length?'mze: OK':'mze: NG')+' errors: '+(errs.join(' | ')||'none'));await b.close();srv.close()});
