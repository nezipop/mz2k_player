// type immediate lines into the real MZ-1Z001 and show what each printed
const {boot}=require('./h.js');const b=boot();
for(const l of process.argv.slice(2)){b.type(l+'\r');b.sec(+process.env.W||0.6);
 const L=b.scr().split('\n');let i=-1;L.forEach((x,k)=>{if(x.trim()===l.trim()||x.startsWith(l.slice(0,38)))i=k;});
 console.log(JSON.stringify(l),'->',JSON.stringify(L.slice(i+1).filter(x=>x.trim()&&x.trim()!=='Ready'&&x.trim()!=='.')));}
