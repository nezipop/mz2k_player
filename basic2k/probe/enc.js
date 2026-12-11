const {boot}=require('./h.js');const b=boot();
const lines=process.argv.slice(2);
lines.forEach((l,i)=>{b.type((10+i)+' '+l+'\r');b.sec(0.2);});
const m=b.mz.ram;let p=0x545c;
while(m[p]|m[p+1]<<8){const n=m[p]|m[p+1]<<8;const ln=m[p+2]|m[p+3]<<8;const body=Array.from(m.slice(p+4,n-1));
 console.log(ln, body.map(x=>x>=0x20&&x<0x7f&&x!==0x20?String.fromCharCode(x):'['+x.toString(16)+']').join(''));p=n;}
const L=b.scr().split('\n').filter(l=>l.trim());console.log('screen tail:',L.slice(-3).join(' | '));
