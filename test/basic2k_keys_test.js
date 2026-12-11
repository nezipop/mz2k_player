// basic2k_keys_test.js -- 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, not shipped): every key typed in each mode (normal, SHIFT,
//   カナ, カナ + SHIFT, GRPH, GRPH + SHIFT): the character at the cursor (11D1h column, 11D2h row) must be the same; and the
//   modes: one at a time, the same key again ends it, CR ends it (2026-12-02)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
require(R+'/web/js/keymap.js');const K=globalThis.MZKEYS;
const skip=/^(SHIFT|GRPH|カナ|SFT LOCK|BREAK|CR|DEL|INST|CLR|HOME|TAB|F\d+|↑|↓|←|→|ENT|テ00)$/;
const keys=[];K.NAMES.forEach((r,row)=>r.forEach((n,bit)=>{if(n&&!skip.test(n)&&row<11)keys.push([row,bit,n])}));
function record(which){const out={};
for(const mode of ['', 'S', 'カナ', 'カナS', 'GRPH', 'GRPHS']){
  const h=require(R+'/basic2k/probe/'+which).boot();const m=h.mz;h.sec(1);
  const press=(r,b,s)=>{m.key(r,1<<b,1);h.sec(s||0.06);m.key(r,1<<b,0);h.sec(0.12)};
  const mk=mode.replace('S','');if(mk){const [mr,mb]={カナ:[11,3],GRPH:[11,0]}[mk];m.key(mr,1<<mb,1);h.sec(0.1);m.key(mr,1<<mb,0);h.sec(0.4);}
  const sh=mode.endsWith('S');const t=[];
  for(const [r,b,n] of keys){
    const c0=m.ram[0x11d1],r0=m.ram[0x11d2];
    if(sh)m.key(11,4,1);press(r,b);if(sh){m.key(11,4,0);h.sec(0.05);}
    const c1=m.ram[0x11d1],r1=m.ram[0x11d2];
    let v=null;if(r1===r0&&c1===c0+1)v=m.txt[r0*40+c0];else if(r1===r0+1&&c0===39&&c1===0)v=m.txt[r0*40+c0];
    t.push([r,b,n,v]);
    if(v!==null){press(10,3);} else { // put the cursor back if it moved
      if(r1!==r0||c1!==c0){h.type('\r');h.sec(0.5);}
    }
  }
  out[mode||'N']=t;
}
return out;}
const a=record('h.js'),b=record('h2k.js');let n=0,bad=0;
for(const md in a)a[md].forEach((x,i)=>{n++;const y=b[md][i];if(x[3]!==y[3]){bad++;if(bad<20)console.log('FAIL '+md+' '+x[2]+': real '+x[3]+', 2K '+y[3]);}});
console.log((bad?'FAIL ':'OK   ')+'every key in 6 modes: '+n+' keys, '+bad+' different');
// the modes together
const combos=[['カナ','GRPH','A'],['カナ','GRPH','GRPH','A'],['GRPH','カナ','カナ','A'],['SFT LOCK','カナ','A'],['カナ','SFT LOCK','A'],['カナ','CR','A'],['カナ','A','DEL','A'],['GRPH','←','A']];
const P={'カナ':[11,3],GRPH:[11,0],'SFT LOCK':[11,1],A:[4,1],CR:[3,2],DEL:[10,3],'←':[3,5]};
const run=f=>combos.map(seq=>{const h=require(R+'/basic2k/probe/'+f).boot();const m=h.mz;h.sec(1);const o=[];
  for(const k of seq){const c0=m.ram[0x11d1],r0=m.ram[0x11d2];const [r,bb]=P[k];m.key(r,1<<bb,1);h.sec(0.1);m.key(r,1<<bb,0);h.sec(0.4);if(k==='A')o.push(m.txt[r0*40+c0]);}
  const s=new Set();const c=m.ram[0x11d1],r=m.ram[0x11d2];for(let i=0;i<40;i++){h.sec(0.02);s.add(m.txt[r*40+c])}return seq.join('+')+' '+o.join(',')+' '+[...s].sort().join('/');});
const ra=run('h.js'),rb2=run('h2k.js');ra.forEach((x,i)=>{const c=x===rb2[i];if(!c)bad++;console.log((c?'OK   ':'FAIL ')+'modes '+x+(c?'':' / '+rb2[i]));});
console.log(bad?bad+' FAILED':'BASIC2K KEYS OK');process.exit(bad?1:0);
