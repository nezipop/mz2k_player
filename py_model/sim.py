# sim.py -- run MAPTEST.mzt in a T-state model and check the screen against the reference renderer
import sys,struct,re
from z80t import Z80
from PIL import Image, ImageDraw
import gen
TICK=131072            # 32.768 ms at 4 MHz (no wait states in this model)
class Mem:
    def __init__(s,mz): s.ram=bytearray(65536); s.mz=mz
    def __getitem__(s,a):
        mz=s.mz; m=mz.e8&0xC0
        if a>=0xC000 and m==0x80: mz.greads+=1; return mz.g[(mz.f7&3)-1][a-0xC000] if mz.f7&3 else 0xff
        if 0xD000<=a<0xE000 and m==0xC0: return mz.txt[a-0xD000]
        return s.ram[a]          # v28: with V-RAM off (E8h bit 7 = 0) C000h..FFFFh is RAM
    def write(s,a,v):
        mz=s.mz; m=mz.e8&0xC0
        if a>=0xC000 and m==0x80:
            if mz.f7&3: mz.g[(mz.f7&3)-1][a-0xC000]=v
            mz.gwrites+=1; return
        if 0xD000<=a<0xE000 and m==0xC0: mz.txt[a-0xD000]=v; return
        if a>=0xC000 and mz.e8&0x80: mz.badw.append((a,mz.cpu.pc)); return
        s.ram[a]=v
class MZ:
    def __init__(s,mzt,lst):
        d=open(mzt,'rb').read(); size,load,exe=struct.unpack('<HHH',d[0x12:0x18])
        s.g=[bytearray(16384) for _ in range(3)]; s.txt=bytearray(4096)
        s.e8=0x40; s.f7=1; s.f6=0; s.gwrites=0; s.greads=0; s.badw=[]
        s.mem=Mem(s)
        import random; r=random.Random(1)
        for i in range(0x8000,0xC000): s.mem.ram[i]=r.randrange(256)    # RAM is not zero at power on
        s.mem.ram[load:load+size]=d[128:128+size]
        s.cpu=Z80(s.mem,s.inp,s.outp); s.cpu.pc=exe
        s.keys={}; s.t0=0; s.fdc=None
        s.L={m.group(1):int(m.group(2),16) for m in re.finditer(r'^(\w+)\s+EQU\s+0?([0-9A-F]+)H',open(lst,encoding='cp932',errors='ignore').read(),re.M)}
    def inp(s,p,cpu):
        p&=255
        if p==0xE5: return 5-((s.cpu.t-s.t0)//TICK)%5
        if p==0xEA:
            return (~s.keys.get(s.e8&0x0f,0))&0xff if s.e8&0x10 else 0xff
        if p==0xE8: return s.e8
        if 0xD8<=p<=0xDD and s.fdc: return s.fdc.inp(p)
        return 0xff
    def outp(s,p,v,cpu):
        p&=255
        if p==0xE8: s.e8=v
        elif p==0xF7: s.f7=v
        elif p==0xF6: s.f6=v
        elif 0xD8<=p<=0xDD and s.fdc: s.fdc.out(p,v)
    def run_to(s,pc,maxt=4*10**9):
        c=s.cpu; lim=c.t+maxt
        c.step()
        while c.pc!=pc:
            c.step()
            assert c.t<lim,'timeout at pc=%04X'%c.pc
    def run_t(s,dt):
        c=s.cpu; lim=c.t+dt
        while c.t<lim: c.step()
    def v(s,name): return s.mem.ram[s.L[name]]
    def window(s):
        img=[[0]*480 for _ in range(176)]
        for y in range(176):
            for xb in range(60):
                a=y*80+xb; B,R,G=s.g[0][a],s.g[1][a],s.g[2][a]
                for k in range(8):
                    img[y][xb*8+k]=(B>>k&1)|((R>>k&1)<<1)|((G>>k&1)<<2)
        return img
    FACEY=(36,76); FACEXB=(65,75)     # v66: the panel face in the middle of rows 4..9 (v65 (32,72); v64 (124,164), (66,76))
    def face_expected(s):
        """v28: the face area under the panel (lines 124..163, bytes 66..75), as the program should have drawn it"""
        import facegen
        if not hasattr(MZ,'_faces'): MZ._faces=facegen.read_faces()
        W=80; H=40; img=[[0]*W for _ in range(H)]
        u=s.mem.ram[s.L['FACEU']]
        if not u: return img
        name=s.mem.ram[0xA400+(u-1)*32+13]
        fid=facegen.face_id(gen.UNAMES[name]) if name<len(gen.UNAMES) else 0xFF
        hdr=list(s.mem.ram[s.L['FHDR']:s.L['FHDR']+8])
        if fid==0xFF or (fid>=10 and fid not in hdr): return img
        col=5 if u<11 else 2
        for x in range(8,72): img[0][x]=col; img[39][x]=col
        for y in range(40): img[y][7]=col; img[y][72]=col
        f=MZ._faces[fid]
        for y in range(36):
            for x in range(64):
                ch=f[y][x]; img[2+y][8+x]=0 if ch=='.' else 'kbrmgcyw'.index(ch)
        return img
    def outside_clean(s):
        fa='FACEU' in s.L
        for p in range(3):
            for y in range(200):
                for xb in range(80):
                    if fa and s.FACEY[0]<=y<s.FACEY[1] and s.FACEXB[0]<=xb<s.FACEXB[1]: continue
                    if (y>=176 or xb>=60) and s.g[p][y*80+xb]: return False
        if fa:
            exp=s.face_expected()
            for y in range(40):
                for xb in range(10):
                    a=(s.FACEY[0]+y)*80+s.FACEXB[0]+xb; B,R,G=s.g[0][a],s.g[1][a],s.g[2][a]
                    for k in range(8):
                        if ((B>>k&1)|((R>>k&1)<<1)|((G>>k&1)<<2))!=exp[y][xb*8+k]: s.face_bad=(y,xb*8+k); return False
        return True
    def box_overlay(s,ref):
        """v28: the menu window over the map, when it is open"""
        if 'BOXF' not in s.L or not s.mem.ram[s.L['BOXF']]: return ref
        x0=(s.mem.ram[s.L['BOXC']]-1)*16
        for y in range(112,176):
            for x in range(x0,x0+192): ref[y][x]=0
        for x in range(x0,x0+192): ref[113][x]=7; ref[174][x]=7
        for y in range(114,174): ref[y][x0+1]=7; ref[y][x0+190]=7
        return ref
    def check(s,tag):
        ref=gen.ref_window(s.v('VX'),s.v('VY'),s.v('CX'),s.v('CY'),s.v('ANIM'))
        got=s.window()
        bad=sum(1 for y in range(176) for x in range(480) if ref[y][x]!=got[y][x])
        ok= bad==0 and s.outside_clean() and not s.badw and s.e8==0x80
        print('%-34s VX=%2d VY=%2d CX=%2d CY=%2d ANIM=%d  diff=%d %s'%(tag,s.v('VX'),s.v('VY'),s.v('CX'),s.v('CY'),s.v('ANIM'),bad,'OK' if ok else 'NG'))
        return ok
    def text(s,r,c,w): return ''.join(chr(x) if 32<=x<127 else '.' for x in s.txt[r*40+c:r*40+c+w])
    def image(s,fn):
        im=Image.new('RGB',(640,200)); px=im.load()
        for y in range(200):
            for xb in range(80):
                a=y*80+xb; B,R,G=s.g[0][a],s.g[1][a],s.g[2][a]
                for k in range(8):
                    px[xb*8+k,y]=(255*(R>>k&1),255*(G>>k&1),255*(B>>k&1))
        from PIL import ImageFont
        f=ImageFont.load_default()
        for r in range(25):
            for c in range(40):
                ch=s.txt[r*40+c]
                if ch!=0x20:
                    tmp=Image.new('1',(8,8),0); ImageDraw.Draw(tmp).text((1,-2),chr(ch),font=f,fill=1)
                    for y in range(8):
                        for x in range(8):
                            col=(255,255,255) if tmp.getpixel((x,y)) else (0,0,0)
                            px[c*16+x*2,r*8+y]=col; px[c*16+x*2+1,r*8+y]=col
        im.resize((1280,960),Image.NEAREST).save(fn)
KEY={'U':(1,0x04),'D':(2,0x04),'L':(2,0x10),'R':(2,0x40),'T':(6,0x10),'u':(3,0x08),'d':(3,0x10),'l':(3,0x20),'r':(3,0x40)}
if __name__=='__main__':
    mz=MZ('MAPTEST.mzt','MAPTEST.lst'); L=mz.L; ok=True
    mz.run_to(L['MAIN'])
    print('boot T=%d (%.2f s)'%(mz.cpu.t,mz.cpu.t/4e6))
    ok&=mz.check('boot'); mz.image('shot_boot.png')
    # idle animation: run 1.2 s, check at a moment when no unit is pending
    for i in range(3):
        mz.run_t(int(0.7*4e6))
        while mz.v('APEND'): mz.run_to(L['MAIN'])
        mz.run_to(L['MAIN'])
        ok&=mz.check('idle %d'%i)
    def press(k,n):
        global ok
        for i in range(n):
            mz.keys={KEY[k][0]:KEY[k][1]}
            mz.run_to(L['MOVE']); mz.run_to(L['MAIN'])
            mz.keys={}
            mz.run_t(TICK*4)
            while mz.v('APEND'): mz.run_to(L['MAIN'])
            mz.run_to(L['MAIN'])
        ok&=mz.check('after %s x%d'%(k,n))
    press('R',1); press('R',9); mz.image('shot_scroll1.png')
    press('U',17); press('r',20); press('d',23); press('l',31); press('u',6); press('R',14)
    mz.image('shot_scroll2.png')
    # one scroll step: time and G-RAM writes
    def timed(k):
        mz.keys={KEY[k][0]:KEY[k][1]}; mz.run_to(L['MOVE']); t=mz.cpu.t; w=mz.gwrites
        mz.run_to(L['MAIN']); mz.keys={}
        print('  one step %s: %7d T = %5.1f ms (no-wait model), G-RAM writes %d'%(k,mz.cpu.t-t,(mz.cpu.t-t)/4000,mz.gwrites-w))
        mz.run_t(TICK*4)
    for k in 'RRDDLLUU': timed(k)
    # speed test
    mz.keys={KEY['T'][0]:KEY['T'][1]}; mz.run_to(L['BENCH']); t=mz.cpu.t; mz.keys={}
    mz.run_to(L['MAIN'])
    print('bench T=%d'%(mz.cpu.t-t))
    print('panel:',[mz.text(r,31,9) for r in (12,14,15,17,18)])
    while mz.v('APEND'): mz.run_to(L['MAIN'])
    mz.run_to(L['MAIN'])
    ok&=mz.check('after bench')
    print('G-RAM reads:',mz.greads,' bad writes:',mz.badw[:3],' SP=%04X'%mz.cpu.sp)
    print('ALL OK' if ok else 'SOME NG')
