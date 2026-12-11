// h80.js -- helper: boot the real MZ-80B BASIC (testsw/SB5520.mzt or SB5510.mzf, not shipped; or a path such as out/2KBASICB.mzt) in the player, type, read memory/screen
const fs=require('fs');const {MZ}=require(''+__dirname+'/../../web/js/mz.js');require(''+__dirname+'/../../web/js/keymap.js');const KEYS=globalThis.MZKEYS;
function boot(basic){const mz=new MZ({model:'mz80b',seed:1});const f=basic||'SB5520.mzt';mz.tape.load(fs.readFileSync(f.includes('/')?f:''+__dirname+'/../../testsw/'+f));
 const sec=s=>mz.run(4e6*s);
 const scr=()=>{const w=mz.e8&0x20?80:40;let t='';for(let r=0;r<25;r++){let l='';for(let c=0;c<w;c++){const ch=mz.txt[r*w+c];l+=ch>=32&&ch<127?String.fromCharCode(ch):ch?'.':' ';}t+=l.trimEnd()+'\n';}return t};
 const nameRB={};KEYS.NAMES.forEach((r,row)=>r.forEach((n,bit)=>{if(n&&!(n in nameRB))nameRB[n]=[row,bit];}));
 const key=ch=>{let k,sh=false;const L='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(ch);const l='abcdefghijklmnopqrstuvwxyz'.indexOf(ch);
  if(ch===' ')k=[3,1];else if(ch==='\r')k=[3,2];else if(L>=0)k=[4+((L+1)>>3),(L+1)&7];else if(l>=0){k=[4+((l+1)>>3),(l+1)&7];sh=true;}else{const c=KEYS.CHAR[ch];k=[c[0],c[1]];sh=c[2];}
  if(sh){mz.key(11,4,1);sec(0.02);}mz.key(k[0],1<<k[1],1);sec(0.05);mz.key(k[0],1<<k[1],0);sec(0.02);if(sh)mz.key(11,4,0);sec(0.03);};
 const type=s=>{for(const c of s)key(c);};
 for(let i=0;i<300&&!/Ready/.test(scr());i++)sec(0.1);
 return {mz,sec,scr,type,key,hex:(a,n)=>Array.from(mz.ram.slice(a,a+n),x=>x.toString(16).padStart(2,'0')).join(' ')};}
module.exports={boot};
