const {boot}=require('./h.js');
const pre=process.argv[2]; // 'single' or hex prefix
const b=boot();
b.type('10 REM\r');b.sec(0.3);
const m=b.mz.ram;let a=0x545c;const lines=[];
const vals=[];for(let x=0x80;x<0x100;x++)vals.push(x);
vals.forEach((x,i)=>{const body=pre==='single'?[x]:[parseInt(pre,16),x];const ln=1000+i;const len=4+body.length+1;const nxt=a+len;
 m[a]=nxt&255;m[a+1]=nxt>>8;m[a+2]=ln&255;m[a+3]=ln>>8;body.forEach((v,j)=>m[a+4+j]=v);m[a+4+body.length]=0x0d;a=nxt;});
m[a]=0;m[a+1]=0;
const oldEnd=0x546c, newEnd=a+2, delta=newEnd-0x5465;
let lastLine=0x545c; {let p=0x545c;while(m[p]|m[p+1]<<8){const n=m[p]|m[p+1]<<8;if(!(m[n]|m[n+1]<<8)){lastLine=p;break;}p=n;}}
for(let w=0x524e;w<0x5296;w+=2){const v=m[w]|m[w+1]<<8;if(v>=0x5465&&v<0x5500){const nv=v+delta;m[w]=nv&255;m[w+1]=nv>>8;}}
m[0x4e0e]=lastLine&255;m[0x4e0f]=lastLine>>8;
// find end-of-text pointers: words below 545C that pointed to old end (5465+?) -- guess: search for value 0x5465
const out={};
for(let i=0;i<128;i+=16){b.type('LIST '+(1000+i)+'-'+(1000+i+15)+'\r');b.sec(1.5);
 const L=b.scr().split('\n').map(l=>l.trim()).filter(l=>/^\d{4} /.test(l));for(const l of L){const n=+l.slice(0,4);out[n]=l.slice(5);} }
const res=vals.map((x,i)=>x.toString(16)+':'+JSON.stringify(out[1000+i]===undefined?null:out[1000+i]));
console.log(pre, res.join(' '));
