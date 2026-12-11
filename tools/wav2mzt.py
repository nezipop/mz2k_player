# wav2mzt.py in.wav out.mzt -- decode an MZ-80B / 2000 / 2200 cassette recording
import sys, wave, struct
w = wave.open(sys.argv[1]); n = w.getnframes(); rate = w.getframerate(); sw = w.getsampwidth(); ch = w.getnchannels()
raw = w.readframes(n)
if sw == 1: s = [b - 128 for b in raw[::ch]]
else: s = list(struct.unpack('<%dh' % (len(raw) // 2), raw))[::ch]
# DC removal (moving average) then rising edges
win = int(rate / 1000) or 1
acc = sum(s[:win]); mean = []
for i in range(len(s)):
    if i >= win: acc += s[i] - s[i - win]
    mean.append(acc / win)
pos = s
inv = len(sys.argv) > 3 and sys.argv[3] == 'inv'
if inv: edges = [i for i in range(1, len(pos)) if pos[i - 1] >= 0 > pos[i]]   # falling edges
else: edges = [i for i in range(1, len(pos)) if pos[i - 1] < 0 <= pos[i]]
per = [b - a for a, b in zip(edges, edges[1:])]
import collections
c = collections.Counter(p for p in per if p < rate / 1000 * 1.5)
short = max((k for k in c if k < rate / 1000 * 0.5), key=lambda k: c[k]); th = short * 1.5   # tape speed may differ
bits = ''.join('1' if p > th else '0' for p in per)
print('periods', len(per), 'threshold', round(th, 2), 'long', bits.count('1'), 'short', bits.count('0'))
def find_blocks(bits):
    import re
    out = []
    for m in re.finditer(r'1{15,}0{15,}1', bits):        # (40 or 20) long, (40 or 20) short, 1 long
        g = m.group(); longs = g.find('0'); shorts = len(g) - 1 - longs
        out.append((m.start(), longs, shorts, m.end()))
    return out
blocks = find_blocks(bits)
for b in blocks[:20]: print('sync at', b[0], 'longs', b[1], 'shorts', b[2])
def read(p, cnt):
    data = []
    for _ in range(cnt):
        if p + 9 > len(bits) or bits[p] != '1': return None, p
        data.append(int(bits[p + 1:p + 9], 2)); p += 9
    return bytes(data), p
files = []; hdr = None
for (a, longs, shorts, p) in blocks:
    if longs >= 30:
        h, q = read(p, 130)
        if h is None: continue
        cs = h[128] << 8 | h[129]; ones = sum(bin(x).count('1') for x in h[:128])
        print('header', h[1:18], 'cs ok', cs == ones)
        if cs == ones and (hdr is None or hdr != h[:128]): hdr = h[:128]; got = False
    elif hdr is not None and not got:
        size = hdr[0x12] | hdr[0x13] << 8
        b, q = read(p, size + 2)
        if b is None: print('body short'); continue
        cs = b[size] << 8 | b[size + 1]; ones = sum(bin(x).count('1') for x in b[:size])
        print('body', size, 'cs ok', cs == ones)
        if cs == ones: files.append(hdr + b[:size]); got = True
open(sys.argv[2], 'wb').write(b''.join(files)); print('files', len(files))
