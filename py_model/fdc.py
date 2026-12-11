"""
fdc.py -- 検証用: MZ-2000 のフロッピー制御 (MB8876) を最小限まねる
  データの線が反転しているので、CPU が書いた値・読む値はすべて反転して扱う
  (テンプレートの DISK.asm がコマンド・トラック・セクタ・状態を CPL しているのと同じ)。
  D88 のトラック番号 = シリンダ x 2 + 面 (面は z80as の D88 と同じく反転: (rec>>4)^1)。
  ポート: D8h コマンド/状態, D9h トラック, DAh セクタ, DBh データ, DCh ドライブ・モーター, DDh 面
"""
import struct

class PowerLoss(Exception):
    pass

class FDC:
    def __init__(self, d88path):
        # d88path: ファイル名、またはイメージのバイト列 (再起動のまねをするとき、書き込んだ後のイメージを渡す)
        self.d = bytearray(open(d88path, 'rb').read() if isinstance(d88path, str) else d88path)
        self.offs = [struct.unpack_from('<I', self.d, 0x20 + 4 * i)[0] for i in range(164)]
        self.cyl = 0; self.track_reg = 0; self.sector = 1; self.data = 0
        self.side = 0; self.motor = 0
        self.status = 0
        self.buf = b''; self.pos = 0; self.multi = False
        self.reads = 0
        self.writes = 0                     # 書いたセクタの数
        self.wp = False                     # True: 書き込み禁止 (タイプ I の状態の bit6)
        self.write_limit = None             # 数を入れると、その数のセクタを書いたあとの書き込みは電源が切れたことにする (PowerLoss)
        self.wbuf = None; self.wsec = None
        self.write_log = []                 # 書いたレコードの (シリンダ, 面, セクタ)
        self.not_ready = False              # True: ディスクが入っていない (状態の bit7)

    def _sector_pos(self, cyl, side, sec):
        t = cyl * 2 + (side ^ 1)
        o = self.offs[t]
        if not o: return None
        n = struct.unpack_from('<H', self.d, o + 4)[0]
        for k in range(n):
            p = o + k * 272
            if self.d[p + 2] == sec:
                return p + 16
        return None

    def _sector_data(self, cyl, side, sec):
        t = cyl * 2 + (side ^ 1)
        o = self.offs[t]
        if not o: return None
        n = struct.unpack_from('<H', self.d, o + 4)[0]
        for k in range(n):
            p = o + k * 272
            if self.d[p + 2] == sec:
                return self.d[p + 16:p + 16 + 256]
        return None

    def out(self, port, v):
        v = (~v) & 0xFF                               # 反転した線
        if port == 0xD8:
            cmd = v & 0xF0
            if cmd == 0x00: self.cyl = 0; self.track_reg = 0; self.status = 0x04        # restore (track0)
            elif cmd == 0x10:
                self.cyl = self.data; self.track_reg = self.data; self.status = (0x04 if self.cyl == 0 else 0) | (0x40 if self.wp else 0)
            elif cmd in (0xA0, 0xB0):                   # write sector
                if self.write_limit is not None and self.writes >= self.write_limit:
                    raise PowerLoss('電源が切れた (書いたセクタ %d)' % self.writes)
                p = self._sector_pos(self.cyl, self.side, self.sector)
                if self.wp: self.status = 0x40; self.wbuf = None
                elif p is None: self.status = 0x10; self.wbuf = None
                else: self.wbuf = bytearray(); self.wsec = (self.cyl, self.side, self.sector, p); self.status = 0x03
            elif cmd in (0x80, 0x90):                   # read sector (0x90 = multi)
                self.multi = cmd == 0x90
                self._load()
            elif cmd == 0xD0: self.status = 0; self.buf = b''          # force interrupt
            else: raise RuntimeError('FDC command %02X unsupported' % v)
        elif port == 0xD9: self.track_reg = v
        elif port == 0xDA: self.sector = v
        elif port == 0xDB:
            self.data = v
            if self.wbuf is not None:
                self.wbuf.append(v)                     # 反転した線の値 = ディスクに記録される値 (D88 はビット反転で記録)
                if len(self.wbuf) == 256:
                    c, s, sec, p = self.wsec
                    self.d[p:p + 256] = self.wbuf
                    self.writes += 1; self.write_log.append((c, s, sec)); self.wbuf = None; self.status = 0
        elif port == 0xDC: self.motor = (~v) & 0x80      # DC は反転しない線 (MTON は 80h を出す)
        elif port == 0xDD: self.side = v & 1

    def _load(self):
        dat = self._sector_data(self.cyl, self.side, self.sector)
        if dat is None:
            self.status = 0x10; self.buf = b''         # record not found
        else:
            self.buf = dat; self.pos = 0; self.status = 0x03; self.reads += 1   # busy + drq

    def inp(self, port):
        if port == 0xD8:
            return (~(self.status | (0x80 if self.not_ready else 0))) & 0xFF
        if port == 0xDB:
            if self.pos < len(self.buf):
                b = self.buf[self.pos]; self.pos += 1
                if self.pos >= len(self.buf):
                    if self.multi:
                        self.sector += 1
                        self._load()
                        if self.status == 0x10: self.status = 0x01   # 次がなければ busy のまま (force interrupt を待つ)
                    else:
                        self.status = 0
                return (~b) & 0xFF                      # 反転した線 (D88 の内容が反転して入っているので元に戻る)
            return 0xFF
        return 0xFF
