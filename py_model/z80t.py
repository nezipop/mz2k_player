# z80t.py  minimal Z80 core with T-state counting (enough for MZ-2000 test programs)
class Z80:
    def __init__(s, mem, inp, outp):
        s.m = mem; s.inp = inp; s.outp = outp
        s.a=s.f=s.b=s.c=s.d=s.e=s.h=s.l=0
        s.a_=s.f_=s.b_=s.c_=s.d_=s.e_=s.h_=s.l_=0
        s.ix=s.iy=0; s.sp=0; s.pc=0; s.t=0; s.halted=False
    # helpers
    def rb(s,a): return s.m[a&0xffff]
    def wb(s,a,v): s.m.write(a&0xffff,v&0xff)
    def rw(s,a): return s.rb(a)|(s.rb(a+1)<<8)
    def ww(s,a,v): s.wb(a,v); s.wb(a+1,v>>8)
    def fetch(s):
        v=s.rb(s.pc); s.pc=(s.pc+1)&0xffff; return v
    def fw(s): lo=s.fetch(); return lo|(s.fetch()<<8)
    def push(s,v): s.sp=(s.sp-2)&0xffff; s.ww(s.sp,v)
    def pop(s): v=s.rw(s.sp); s.sp=(s.sp+2)&0xffff; return v
    @property
    def hl(s): return s.h<<8|s.l
    @hl.setter
    def hl(s,v): s.h=(v>>8)&0xff; s.l=v&0xff
    @property
    def de(s): return s.d<<8|s.e
    @de.setter
    def de(s,v): s.d=(v>>8)&0xff; s.e=v&0xff
    @property
    def bc(s): return s.b<<8|s.c
    @bc.setter
    def bc(s,v): s.b=(v>>8)&0xff; s.c=v&0xff
    # flags S Z - H - PV N C
    @staticmethod
    def par(v):
        v^=v>>4; v^=v>>2; v^=v>>1; return 0 if v&1 else 4
    def szp(s,v): return (v&0x80)|(0x40 if v==0 else 0)|s.par(v)
    def add8(s,a,b,c=0):
        r=a+b+c; rr=r&0xff
        s.f=(rr&0x80)|(0x40 if rr==0 else 0)|((a^b^rr)&0x10)|(4 if ((a^~b)&(a^rr)&0x80) else 0)|(1 if r>0xff else 0)
        return rr
    def sub8(s,a,b,c=0):
        r=a-b-c; rr=r&0xff
        s.f=(rr&0x80)|(0x40 if rr==0 else 0)|((a^b^rr)&0x10)|(4 if ((a^b)&(a^rr)&0x80) else 0)|2|(1 if r<0 else 0)
        return rr
    def getr(s,i,px=None,d=0):
        if i==0: return s.b
        if i==1: return s.c
        if i==2: return s.d
        if i==3: return s.e
        if i==4: return (s.ix>>8 if px=='ix' else s.iy>>8 if px=='iy' else s.h)
        if i==5: return (s.ix&0xff if px=='ix' else s.iy&0xff if px=='iy' else s.l)
        if i==6: return s.rb(s.addr(px,d))
        return s.a
    def setr(s,i,v,px=None,d=0):
        v&=0xff
        if i==0: s.b=v
        elif i==1: s.c=v
        elif i==2: s.d=v
        elif i==3: s.e=v
        elif i==4:
            if px=='ix': s.ix=(s.ix&0xff)|(v<<8)
            elif px=='iy': s.iy=(s.iy&0xff)|(v<<8)
            else: s.h=v
        elif i==5:
            if px=='ix': s.ix=(s.ix&0xff00)|v
            elif px=='iy': s.iy=(s.iy&0xff00)|v
            else: s.l=v
        elif i==6: s.wb(s.addr(px,d),v)
        else: s.a=v
    def addr(s,px,d):
        if px=='ix': return (s.ix+d)&0xffff
        if px=='iy': return (s.iy+d)&0xffff
        return s.hl
    def getrp(s,i,px):
        if i==0: return s.bc
        if i==1: return s.de
        if i==2: return s.ix if px=='ix' else s.iy if px=='iy' else s.hl
        return s.sp
    def setrp(s,i,v,px):
        v&=0xffff
        if i==0: s.bc=v
        elif i==1: s.de=v
        elif i==2:
            if px=='ix': s.ix=v
            elif px=='iy': s.iy=v
            else: s.hl=v
        else: s.sp=v
    def cond(s,i):
        f=s.f
        return [not f&0x40, f&0x40, not f&1, f&1, not f&4, f&4, not f&0x80, f&0x80][i]
    def alu(s,op,v):
        a=s.a
        if op==0: s.a=s.add8(a,v)
        elif op==1: s.a=s.add8(a,v,s.f&1)
        elif op==2: s.a=s.sub8(a,v)
        elif op==3: s.a=s.sub8(a,v,s.f&1)
        elif op==4: s.a=a&v; s.f=s.szp(s.a)|0x10
        elif op==5: s.a=a^v; s.f=s.szp(s.a)
        elif op==6: s.a=a|v; s.f=s.szp(s.a)
        else: s.sub8(a,v)
    def step(s):
        op=s.fetch(); px=None
        if op==0xDD or op==0xFD:
            px='ix' if op==0xDD else 'iy'; op=s.fetch(); s.t+=4
            if op==0xCB: return s.cbx(px)
        if op==0xCB: return s.cb()
        if op==0xED: return s.ed()
        x=op>>6; y=(op>>3)&7; z=op&7
        if x==1:
            if op==0x76: s.halted=True; s.t+=4; return
            if y==6 or z==6:
                d=0
                if px: d=s.fetch(); d=d-256 if d>127 else d; s.t+=8
                if y==6: s.setr(6,s.getr(z),px,d)
                else: s.setr(y,s.getr(6,px,d))
                s.t+=7; return
            s.setr(y,s.getr(z,px),px); s.t+=4; return
        if x==2:
            d=0
            if z==6:
                if px: d=s.fetch(); d=d-256 if d>127 else d; s.t+=8
                s.t+=3
            s.alu(y,s.getr(z,px,d)); s.t+=4; return
        if x==0:
            if z==0:
                if y==0: s.t+=4; return
                if y==1:
                    s.a,s.a_=s.a_,s.a; s.f,s.f_=s.f_,s.f; s.t+=4; return
                if y==2:
                    e=s.fetch(); e=e-256 if e>127 else e
                    s.b=(s.b-1)&0xff
                    if s.b: s.pc=(s.pc+e)&0xffff; s.t+=13
                    else: s.t+=8
                    return
                e=s.fetch(); e=e-256 if e>127 else e
                if y==3 or s.cond(y-4): s.pc=(s.pc+e)&0xffff; s.t+=12
                else: s.t+=7
                return
            if z==1:
                p=y>>1
                if y&1==0: s.setrp(p,s.fw(),px); s.t+=10; return
                a=s.getrp(2,px); b=s.getrp(p,px); r=a+b
                s.f=(s.f&0xc4)|(1 if r>0xffff else 0)|(((a^b^r)>>8)&0x10)
                s.setrp(2,r,px); s.t+=11; return
            if z==2:
                if y==0: s.wb(s.bc,s.a); s.t+=7
                elif y==1: s.a=s.rb(s.bc); s.t+=7
                elif y==2: s.wb(s.de,s.a); s.t+=7
                elif y==3: s.a=s.rb(s.de); s.t+=7
                elif y==4: s.ww(s.fw(),s.getrp(2,px)); s.t+=16
                elif y==5: s.setrp(2,s.rw(s.fw()),px); s.t+=16
                elif y==6: s.wb(s.fw(),s.a); s.t+=13
                else: s.a=s.rb(s.fw()); s.t+=13
                return
            if z==3:
                p=y>>1
                s.setrp(p,s.getrp(p,px)+(1 if y&1==0 else -1),px); s.t+=6; return
            if z==4 or z==5:
                d=0
                if y==6:
                    if px: d=s.fetch(); d=d-256 if d>127 else d; s.t+=8
                    s.t+=7
                v=s.getr(y,px,d); c=s.f&1
                if z==4: r=s.add8(v,1)
                else: r=s.sub8(v,1)
                s.f=(s.f&0xfe)|c
                s.setr(y,r,px,d); s.t+=4; return
            if z==6:
                d=0
                if y==6 and px: d=s.fetch(); d=d-256 if d>127 else d; s.t+=5
                n=s.fetch(); s.setr(y,n,px,d); s.t+=(10 if y==6 else 7); return
            # z==7
            a=s.a; c=s.f&1
            if y==0: c=a>>7; s.a=((a<<1)|c)&0xff
            elif y==1: c=a&1; s.a=(a>>1)|(c<<7)
            elif y==2: n=a>>7; s.a=((a<<1)|c)&0xff; c=n
            elif y==3: n=a&1; s.a=(a>>1)|(c<<7); c=n
            elif y==4: raise Exception('DAA')
            elif y==5: s.a=a^0xff; s.f|=0x12; s.t+=4; return
            elif y==6: s.f=(s.f&0xc4)|1; s.t+=4; return
            else: s.f=(s.f&0xc4)|((s.f&1)^1); s.t+=4; return
            s.f=(s.f&0xc4)|c; s.t+=4; return
        # x==3
        if z==0:
            if s.cond(y): s.pc=s.pop(); s.t+=11
            else: s.t+=5
            return
        if z==1:
            if y&1==0:
                p=y>>1
                v=s.pop()
                if p==3: s.a=v>>8; s.f=v&0xff
                else: s.setrp(p,v,px)
                s.t+=10; return
            if y==1: s.pc=s.pop(); s.t+=10; return
            if y==3:
                s.b,s.b_=s.b_,s.b; s.c,s.c_=s.c_,s.c; s.d,s.d_=s.d_,s.d
                s.e,s.e_=s.e_,s.e; s.h,s.h_=s.h_,s.h; s.l,s.l_=s.l_,s.l; s.t+=4; return
            if y==5: s.pc=s.getrp(2,px); s.t+=4; return
            s.sp=s.getrp(2,px); s.t+=6; return
        if z==2:
            a=s.fw()
            if s.cond(y): s.pc=a
            s.t+=10; return
        if z==3:
            if y==0: s.pc=s.fw(); s.t+=10; return
            if y==2: n=s.fetch(); s.outp(n,s.a,s); s.t+=11; return
            if y==3: n=s.fetch(); s.hi=s.a; s.a=s.inp(n,s)&0xff; s.t+=11; return
            if y==4:
                v=s.rw(s.sp); s.ww(s.sp,s.getrp(2,px)); s.setrp(2,v,px); s.t+=19; return
            if y==5:
                v=s.de; s.de=s.hl; s.hl=v; s.t+=4; return
            s.t+=4; return  # DI / EI
        if z==4:
            a=s.fw()
            if s.cond(y): s.push(s.pc); s.pc=a; s.t+=17
            else: s.t+=10
            return
        if z==5:
            if y&1==0:
                p=y>>1
                v=(s.a<<8|s.f) if p==3 else s.getrp(p,px)
                s.push(v); s.t+=11; return
            if y==1:
                a=s.fw(); s.push(s.pc); s.pc=a; s.t+=17; return
            raise Exception('bad op %02x'%op)
        if z==6:
            s.alu(y,s.fetch()); s.t+=7; return
        s.push(s.pc); s.pc=y*8; s.t+=11
    def rot(s,y,v):
        c=s.f&1
        if y==0: c=v>>7; r=((v<<1)|c)&0xff
        elif y==1: c=v&1; r=(v>>1)|(c<<7)
        elif y==2: n=v>>7; r=((v<<1)|c)&0xff; c=n
        elif y==3: n=v&1; r=(v>>1)|(c<<7); c=n
        elif y==4: c=v>>7; r=(v<<1)&0xff
        elif y==5: c=v&1; r=(v>>1)|(v&0x80)
        elif y==6: c=v>>7; r=((v<<1)|1)&0xff
        else: c=v&1; r=v>>1
        s.f=s.szp(r)|c; return r
    def cb(s):
        op=s.fetch(); x=op>>6; y=(op>>3)&7; z=op&7
        v=s.getr(z); s.t+=8+(7 if z==6 else 0)
        if x==0: s.setr(z,s.rot(y,v))
        elif x==1:
            s.f=(s.f&1)|0x10|(0 if v>>y&1 else 0x44); s.t-= (3 if z==6 else 0)
        elif x==2: s.setr(z,v&~(1<<y))
        else: s.setr(z,v|(1<<y))
    def cbx(s,px):
        d=s.fetch(); d=d-256 if d>127 else d; op=s.fetch()
        x=op>>6; y=(op>>3)&7; a=s.addr(px,d); v=s.rb(a); s.t+=19
        if x==0: s.wb(a,s.rot(y,v))
        elif x==1: s.f=(s.f&1)|0x10|(0 if v>>y&1 else 0x44); s.t-=3
        elif x==2: s.wb(a,v&~(1<<y))
        else: s.wb(a,v|(1<<y))
    def ed(s):
        op=s.fetch(); x=op>>6; y=(op>>3)&7; z=op&7
        if x==1:
            if z==0: s.hi=s.b; v=s.inp(s.c,s)&0xff; s.f=(s.f&1)|s.szp(v); (y!=6) and s.setr(y,v); s.t+=12; return
            if z==1: s.outp(s.c,s.getr(y) if y!=6 else 0,s); s.t+=12; return
            if z==2:
                p=y>>1; a=s.hl; b=s.getrp(p,None); c=s.f&1
                if y&1==0: r=a-b-c; rr=r&0xffff; s.f=((rr>>8)&0x80)|(0x40 if rr==0 else 0)|(4 if ((a^b)&(a^rr)&0x8000) else 0)|2|(1 if r<0 else 0)
                else: r=a+b+c; rr=r&0xffff; s.f=((rr>>8)&0x80)|(0x40 if rr==0 else 0)|(4 if ((a^~b)&(a^rr)&0x8000) else 0)|(1 if r>0xffff else 0)
                s.hl=rr; s.t+=15; return
            if z==3:
                p=y>>1; a=s.fw()
                if y&1==0: s.ww(a,s.getrp(p,None))
                else: s.setrp(p,s.rw(a),None)
                s.t+=20; return
            if z==4: s.a=s.sub8(0,s.a); s.t+=8; return
            if z==6: s.t+=8; return
            raise Exception('ED %02x'%op)
        if op==0xA2:   # INI (その35: ディスクの読み込み)
            s.hi=s.b; s.wb(s.hl,s.inp(s.c,s)); s.hl=s.hl+1; s.b=(s.b-1)&0xff
            s.f=(s.f&0xbf)|2|(0x40 if s.b==0 else 0); s.t+=16; return
        if op in (0xA0,0xB0):
            while True:
                s.wb(s.de,s.rb(s.hl)); s.hl=s.hl+1; s.de=s.de+1; s.bc=s.bc-1
                s.f=(s.f&0xc1)|(4 if s.bc else 0)
                if op==0xA0 or s.bc==0: s.t+=16; return
                s.t+=21
        raise Exception('ED %02x'%op)
