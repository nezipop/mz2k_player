// tape_wavforms_test.js -- recordings in the forms phones and editors write (2026-12-02: an iPhone user's .wav would not load):
//   8 / 16 / 24 / 32-bit, 32-bit float, WAVE_FORMAT_EXTENSIBLE, stereo with the signal on one side, quiet, noisy, inverted,
//   soft-edged, low rates.  A SAVE recorded by 2K BASIC, made into each; Tape.parseWAV must give the same file
'use strict';
global.window=global;require(__dirname+'/../web/js/tape.js');const Tape=global.Tape;
const h=require(__dirname+'/../basic2k/probe/h2k.js').boot();for(let i=0;i<40&&!/Ready/.test(h.scr());i++)h.sec(0.25);
h.mz.tape.blank();const tp=h.mz.tape;let edges=null,mzt=null;const er=tp.endRecording.bind(tp);tp.endRecording=function(){edges=this.recEdges.slice();er();};tp.onsave=m=>mzt=Buffer.from(m);
h.type('10 PRINT "HELLO"\r');h.sec(.5);h.type('SAVE "X"\r');for(let i=0;i<120&&!edges;i++)h.sec(0.5);
// edges: [t, level, t, level ...]
const lv=(t)=>{};const T0=edges[0],T1=edges[edges.length-2];
function pcm(rate,opt){opt=opt||{};const n=Math.ceil((T1-T0)/4e6*rate)+rate;const out=new Float64Array(n);let k=0,level=0;
 for(let i=0;i<n;i++){const t=T0-0.5e6*0+ i*4e6/rate - 0.25*4e6*0;while(k<edges.length&&edges[k]<=T0+(i-rate/2)*4e6/rate){level=edges[k+1];k+=2;}
  let v=level?1:-1; if(opt.smooth){} out[i]=v;}
 if(opt.smooth){const o2=new Float64Array(n);let a=0;for(let i=0;i<n;i++){a+= (out[i]-a)*opt.smooth;o2[i]=a;}return o2;}
 return out;}
function wav(samples,rate,{bits=16,ch=1,which=0,fmt=1,gain=0.8,noise=0,ext=false,invert=false}={}){
 const bps=bits/8,n=samples.length,data=n*ch*bps,fmtLen=ext?40:16,buf=Buffer.alloc(12+8+fmtLen+8+data);let o=0;
 buf.write('RIFF',0);buf.writeUInt32LE(buf.length-8,4);buf.write('WAVE',8);buf.write('fmt ',12);buf.writeUInt32LE(fmtLen,16);
 buf.writeUInt16LE(ext?0xFFFE:fmt,20);buf.writeUInt16LE(ch,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*ch*bps,28);buf.writeUInt16LE(ch*bps,32);buf.writeUInt16LE(bits,34);
 if(ext){buf.writeUInt16LE(22,36);buf.writeUInt16LE(bits,38);buf.writeUInt32LE(ch===1?4:3,40);buf.writeUInt16LE(fmt,44);buf.write('\x00\x00\x00\x00\x10\x00\x80\x00\x00\xaa\x00\x38\x9b\x71',46,'binary');}
 o=20+fmtLen;buf.write('data',o);buf.writeUInt32LE(data,o+4);o+=8;
 let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x40000000-1;};
 for(let i=0;i<n;i++)for(let c=0;c<ch;c++){let v=(c===which||which<0)?samples[i]*gain*(invert?-1:1):0;v+=noise*rnd();v=Math.max(-1,Math.min(1,v));
  if(fmt===3&&bits===32){buf.writeFloatLE(v,o);}else if(bits===8)buf.writeUInt8(Math.round(v*127)+128,o);else if(bits===16)buf.writeInt16LE(Math.round(v*32767),o);else if(bits===24)buf.writeIntLE(Math.round(v*8388607),o,3);else buf.writeInt32LE(Math.round(v*2147483647),o);o+=bps;}
 return buf;}
const cases=[['16 bit mono 44.1k',44100,{}],['8 bit mono 22.05k',22050,{bits:8}],['16 bit stereo both 48k',48000,{ch:2,which:-1}],['16 bit stereo LEFT only',48000,{ch:2,which:0}],['16 bit stereo RIGHT only',48000,{ch:2,which:1}],
 ['24 bit mono 48k',48000,{bits:24}],['32 bit int mono 48k',48000,{bits:32}],['32 bit float mono 48k',48000,{bits:32,fmt:3}],['32 bit float stereo 48k ext',48000,{bits:32,fmt:3,ch:2,which:-1,ext:true}],
 ['16 bit ext mono 48k',48000,{ext:true}],['16 bit quiet (gain 0.02)',44100,{gain:0.02}],['16 bit noisy',44100,{noise:0.3}],['16 bit inverted',44100,{invert:true}],['16 bit smoothed (lowpass)',44100,{},0.15],['16 bit 8 kHz',8000,{}],['16 bit 16 kHz',16000,{}]];
// a big file, as some WAV makers write it (each block once, the mark "40 long + 41 short" with no long after it, a sine
//   at 22050 Hz): 20 KB of FFh, so the 1 bits pass 65535 and the 2-byte checksum wraps (2026-12-02: such a file would not load)
function bigWAV(){const rate=22050,sm=[];const tone=(n)=>{for(let i=0;i<n;i++)sm.push(Math.sin(2*Math.PI*i/n));};const bit=b=>tone(b?15:7);
 const byte=v=>{bit(1);for(let k=7;k>=0;k--)bit((v>>k)&1);};const blk=a=>{let c=0;for(const v of a)for(let x=v;x;x&=x-1)c++;for(const v of a)byte(v);byte((c>>8)&255);byte(c&255);bit(1);};
 const size=20480,hdr=new Uint8Array(128);hdr[0]=1;const nm='BIG\r';for(let i=0;i<17;i++)hdr[1+i]=i<nm.length?nm.charCodeAt(i):13;hdr[0x12]=size&255;hdr[0x13]=size>>8;hdr[0x15]=0x80;
 for(let i=0;i<2000;i++)bit(0);for(let i=0;i<40;i++)bit(1);for(let i=0;i<41;i++)bit(0);blk(hdr);for(let i=0;i<1000;i++)bit(0);for(let i=0;i<20;i++)bit(1);for(let i=0;i<21;i++)bit(0);
 const body=new Uint8Array(size).fill(255);blk(body);for(let i=0;i<200;i++)bit(0);
 const w=wav(Float64Array.from(sm),rate,{bits:8});return {w,body};}
let bad=0;
{const {w,body}=bigWAV();const m=Tape.parseWAV(w);const ok=!!m&&m.length===128+body.length&&Buffer.from(m).slice(128).equals(Buffer.from(body));if(!ok)bad++;console.log((ok?'OK    ':'FAIL  ')+'a 20 KB file, each block once, the checksum past 65535');}
for(const [n,rate,opt,sm] of cases){const s=pcm(rate,{smooth:sm});const w=wav(s,rate,opt);const m=Tape.parseWAV(w);const ok=m&&mzt&&Buffer.from(m).slice(0,0x80+0x10).equals(mzt.slice(0,0x90));if(!ok)bad++;console.log((ok?'OK    ':(m?'WRONG ':'FAIL  '))+n);}
console.log(bad?'TAPE WAV FORMS: '+bad+' FAILED':'TAPE WAV FORMS OK');process.exit(bad?1:0);
