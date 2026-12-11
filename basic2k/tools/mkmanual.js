// mkmanual.js -- the manuals of the three BASICs (basic2k/manual/*.md): the reserved words, the addresses in use, the free areas.
//   The tables are made from the sources and from the assembler's label list of each build (so they follow the code):
//   node tools/mkmanual.js   (needs z80as in Z80AS or PATH, as build.sh does)
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.join(__dirname, '..'), SRC = ROOT + '/src', Z = process.env.Z80AS || 'z80as';
const { ST, ST2, FN } = require('./kwdata.js');
const hex = (v, n) => v.toString(16).toUpperCase().padStart(n || 4, '0') + 'h';

// ---- the builds ----
const BUILDS = {
  k1: { title: '2K BASIC', color: 0, shift: 0, mz80b: 0, sd: 0, file: '2KBASIC.mzt' },
  k1sd: { title: '2K BASIC SD', color: 0, shift: 0x100, mz80b: 0, sd: 1, file: '2KBASICSD.mzt' },
  k2: { title: '2K COLOR BASIC', color: 1, shift: 0x1100, mz80b: 0, sd: 0, file: '2KBASICC.mzt' },
  k2sd: { title: '2K COLOR BASIC SD', color: 1, shift: 0x1100, mz80b: 0, sd: 1, file: '2KBASICCSD.mzt' },
  kb: { title: '2K BASIC 80B', color: 0, shift: 0, mz80b: 1, sd: 0, file: '2KBASICB.mzt' },
};

function assemble(b) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkman-'));
  for (const f of fs.readdirSync(SRC)) fs.copyFileSync(SRC + '/' + f, dir + '/' + f);
  fs.writeFileSync(dir + '/build.inc', `COLOR\tEQU\t${b.color}\nSHIFT\tEQU\t${hex(b.shift)}\nMZ80B\tEQU\t${b.mz80b}\nSD\tEQU\t${b.sd}\n`);
  // a marker before every "DS target-$" of 2kbasic.asm: where the code stops and how far the pad goes
  const gaps = []; let n = 0;
  const lines = fs.readFileSync(dir + '/2kbasic.asm', 'latin1').split('\n').map(l => {
    const m = l.match(/^\s+DS\s+(\w+)-\$/);
    if (!m) return l;
    gaps.push({ id: 'ZZG' + (++n), target: m[1] });
    return 'ZZG' + n + ':\n' + l;
  });
  fs.writeFileSync(dir + '/2kbasic.asm', lines.join('\n'), 'latin1');
  const r = cp.spawnSync(Z, ['-l', '-o' + dir + '/out.bin', '2kbasic.asm'], { cwd: dir, encoding: 'latin1' });
  if (!fs.existsSync(dir + '/out.bin') || /Error/.test(r.stdout + r.stderr)) throw new Error('assembling ' + b.title + ': ' + r.stdout);
  const lab = {};
  for (const l of fs.readFileSync(dir + '/out.lst', 'latin1').split('\n')) { const m = l.match(/^(\S+)\s+EQU\s+([0-9A-F]+)H/); if (m) lab[m[1]] = parseInt(m[2], 16); }
  const size = fs.statSync(dir + '/out.bin').size;
  fs.rmSync(dir, { recursive: true });
  const ev = t => /^[0-9A-F]+H$/i.test(t) ? parseInt(t, 16) : lab[t];
  const pads = gaps.map(g => ({ from: lab[g.id], to: ev(g.target) })).filter(g => g.from !== undefined && g.to !== undefined && g.to > g.from);
  return { lab, size, pads };
}

// ---- the variables the sources declare (name EQU WORK+n / BWORK+n / an address; its comment: size, meaning) ----
function declared() {
  const out = [];
  for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.asm'))) {
    for (const l of fs.readFileSync(SRC + '/' + f, 'latin1').split('\n')) {
      const m = l.match(/^(\w+)\s+EQU\s+(B?WORK\+[0-9A-F]+H?|WORK\+\d+|[0-9A-F]{4}H)\s*(?:;\s*(.*))?$/i);
      if (!m) continue;
      let c = (m[3] || '').trim(), size = 1;
      const s = c.match(/^(\d+)(?:\s*x\s*(\d+))?\s*(?:bytes\b\s*[:,]?|[:,]|$)\s*(.*)$/);
      if (s) { size = +s[1] * +(s[2] || 1); c = s[3]; }
      out.push({ name: m[1], size, note: c.replace(/\s+/g, ' '), file: f });
    }
  }
  return out;
}

// ---- merge ranges, find the holes ----
function holes(used, lo, hi) {   // used: [{a, n}] -> the free [from, to) inside lo..hi
  const r = used.filter(u => u.a < hi && u.a + u.n > lo).map(u => [Math.max(u.a, lo), Math.min(u.a + u.n, hi)]).sort((p, q) => p[0] - q[0]);
  const free = []; let at = lo;
  for (const [a, b] of r) { if (a > at) free.push([at, a]); at = Math.max(at, b); }
  if (at < hi) free.push([at, hi]);
  return free;
}


// ---- measured: the bytes our BASIC wrote while all of test/basic2k_*_test.js ran (probe/wtrace.js -> probe/writes.json) ----
const MZT_NAME = { k1: '2K BASIC', k1sd: '2K BASIC SD', k2: '2K COLOR BASIC', k2sd: '2K COLOR BAS SD', kb: '2K BASIC 80B' };
function measured(key) {
  let all = {}; try { all = JSON.parse(fs.readFileSync(ROOT + '/probe/writes.json')); } catch (e) { return null; }
  return all[MZT_NAME[key]] || null;
}

// ---- the reserved words ----
function words(color) {
  const st = [], fn = [];
  ST.forEach((n, i) => { if (n) st.push({ n, code: 0x80 + i }); });
  if (color) for (const i in ST2) st.push({ n: ST2[i], code: 0x80 + +i, color: 1 });
  st.sort((a, b) => a.code - b.code);
  for (const c in FN) fn.push({ n: FN[c], code: +c });
  fn.sort((a, b) => a.code - b.code);
  return { st, fn };
}
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map(r => '| ' + r.join(' | ') + ' |')].join('\n');

function section(key, decl) {
  const b = BUILDS[key], a = assemble(b), L = a.lab, g = n => L[n];
  const o = [];
  const textStart = g('TXTTAB');
  o.push('### ' + b.title + (b.sd ? '(SD 版)' : ''));
  o.push('');
  o.push(`- 出力: \`out/${b.file}\``);
  o.push(`- 本体: 0000h〜${hex(a.size - 1)}(${a.size} バイト。0000h に置いて 0000h から始める)`);
  o.push(`- 打った行の入れ物(LINEBUF): ${hex(g('LINEBUF'))}〜(最大 ${hex(g('LINEBUF') + 0xFF)} まで)`);
  o.push(`- 作業域(BWORK): ${hex(g('BWORK'))}〜${hex(g('TXTTAB') - 1)}`);
  o.push(b.mz80b ? `- Z80 のスタック: ${hex(0x1000)}〜${hex(g('STACKT') - 1)}(下へ伸びる。初めの SP = ${hex(g('STACKT'))}。CRBUF と重なる。プログラムを走らせている間は CRBUF の所も使える)` : `- Z80 のスタック: ${hex(g('STACKT') - 0x100)}〜${hex(g('STACKT') - 1)}(下へ伸びる。初めの SP = ${hex(g('STACKT'))})`);
  o.push(`- BASIC のプログラム(TXTTAB): ${hex(textStart)}〜(起動画面の「${b.mz80b ? 44268 : (b.color ? 39148 : b.sd ? 43244 : 43500)} Bytes」= ${hex(textStart)} から FE48h まで。LIMIT MAX = FF00h、そのうち 184 バイトは FOR・GOSUB 用)`);
  o.push('');

  // fixed places and the declared variables of this build
  const used = [];
  const rows = [];
  for (const d of decl) {
    const addr = L[d.name];
    if (addr === undefined) continue;
    const inWork = (addr >= 0x1000 && addr < 0x1300) || (addr >= g('BWORK') && addr < g('TXTTAB'));
    if (!inWork) continue;
    rows.push({ addr, ...d });
  }
  rows.sort((p, q) => p.addr - q.addr || p.name.localeCompare(q.name));
  // names at the same address are one entry (the one with a size and a note first; the others as "別名")
  const fixedNames = new Set(['BWORK', 'STACKT', 'TXTTAB', 'BUFER', 'CSRX', 'CSRY', 'THDR', 'DKTAB', 'FNTXT', 'CRBUF', 'LINEBUF']);
  const byAddr = new Map();
  for (const r of rows) { if (fixedNames.has(r.name) || r.name === 'WORK') continue; (byAddr.get(r.addr) || byAddr.set(r.addr, []).get(r.addr)).push(r); }
  const list = [];
  for (const [, g2] of byAddr) {
    g2.sort((p, q) => (q.note ? 1 : 0) - (p.note ? 1 : 0) || q.size - p.size);
    const h = { ...g2[0] };
    const al = g2.slice(1).map(x => x.name).filter(x => x !== h.name);
    if (al.length) h.note = (h.note ? h.note + ' ' : '') + '(別名: ' + al.join(' ') + ')';
    h.size = Math.max(...g2.map(x => x.size));
    list.push(h);
  }
  list.sort((p, q) => p.addr - q.addr);
  const fixed = [
    { addr: g('CRBUF'), size: 0x100, name: 'CRBUF', note: '中間コードの 1 行(打った行を変えたもの)' },
    { addr: g('LINEBUF'), size: 0x100, name: 'LINEBUF', note: '打った行(画面から読んだ文字。最大 255 文字と 0Dh)' },
    { addr: g('THDR'), size: 128, name: 'THDR', note: 'テープ / SD のヘッダ(LOAD と 028Eh が置く。本物と同じ場所)' },
    { addr: g('DKTAB'), size: 160, name: 'DKTAB', note: 'F1〜F10 の文字(DEF KEY)' },
    { addr: g('FNTXT'), size: 32, name: 'FNTXT', note: '打った DEF FN の式' },
  ];
  for (const f of fixed) used.push({ a: f.addr, n: f.size });
  for (const r of list) used.push({ a: r.addr, n: r.size });
  if (b.mz80b) used.push({ a: 0x1000, n: g('STACKT') - 0x1000 }); else used.push({ a: g('STACKT') - 0x100, n: 0x100 });

  o.push('#### 使っているアドレス');
  o.push('');
  o.push('場所が決まっているもの(本物の MZ-1Z001 に合わせた場所を含む):');
  o.push('');
  o.push(table(['番地', '大きさ', '名前', '内容'],
    fixed.filter(f => f.size).sort((p, q) => p.addr - q.addr).map(f => [hex(f.addr), f.size, f.name, f.note])
      .concat([[hex(g('BUFER')), 40, 'BUFER', 'モニタの 1 行入力(GETL。SD の「DOS FILE:」と MON の名前もここ)'],
        [hex(g('CSRX')), 1, 'CSRX', 'カーソルの桁'], [hex(g('CSRY')), 1, 'CSRY', 'カーソルの行']])));
  o.push('');
  o.push('作業域の変数(ソースの宣言と注釈から。大きさの書いていないものは 1 バイトとして数えている。内容はソースの注釈のままなので英語):');
  o.push('');
  o.push(table(['番地', '大きさ', '名前', '内容'], list.map(r => [hex(r.addr), r.size, r.name, r.note || ''])));
  o.push('');

  // free areas
  o.push('#### 空き領域(使われていない番地)');
  o.push('');
  o.push('機械語を置く場所、または本体を書き換えるときの余地。ソースに書いてある変数の残りから数え、さらに**試験を全部走らせたとき(`test/basic2k_*_test.js`)に BASIC が書いた番地を除いた**もの。試験が通らない使い方(まれな文や、エラーの経路)で書く番地は、まだ数えていないかもしれません(下の「確かめ方」を見てください)。');
  o.push('');
  used.push({ a: g('BUFER'), n: 40 }, { a: g('CSRX'), n: 2 });
  // what the tests really write there: the declared-free bytes that were written are taken out of the free list
  const wr = measured(key) || [];
  const cand = holes(used, 0x1000, 0x1300).concat(holes(used, g('BWORK'), g('TXTTAB')));
  const extra = wr.filter(x => cand.some(h => x >= h[0] && x < h[1]));
  for (const x of extra) used.push({ a: x, n: 1 });
  console.log(b.title + ': tests wrote ' + wr.length + ' bytes in the work areas; ' + extra.length + ' not covered by a declaration' + (extra.length ? ': ' + extra.slice(0, 16).map(x => hex(x)).join(' ') + (extra.length > 16 ? ' ...' : '') : ''));
  const f1 = holes(used, 0x1000, 0x1300).filter(h => h[1] - h[0] >= 2);
  o.push('**モニタの作業域(1000h〜12FFh。本物の MZ-1Z001 ではモニタが使う所。本物用の機械語ソフトが自分で使うことがある)**: ' + (f1.length ? f1.map(h => `${hex(h[0])}〜${hex(h[1] - 1)}(${h[1] - h[0]})`).join('、') : 'なし'));
  const f2 = holes(used, g('BWORK'), g('TXTTAB')).filter(h => h[1] - h[0] >= 2);
  o.push('');
  o.push(`**BASIC の作業域(${hex(g('BWORK'))}〜${hex(g('TXTTAB') - 1)})**: ` + (f2.length ? f2.map(h => `${hex(h[0])}〜${hex(h[1] - 1)}(${h[1] - h[0]})`).join('、') : 'なし'));
  o.push('');
  const low = a.pads.filter(p => p.to <= 0x1300 && p.from < 0x1000 && p.to - p.from >= 4).sort((p, q) => p.from - q.from);
  o.push('**本体の中の空き(「そのためにあけてある所」。0003h〜0FFFh。モニタの入口の番地を動かさないために、コードの間にある隙間)**: ' +
    low.map(p => `${hex(p.from)}〜${hex(p.to - 1)}(${p.to - p.from})`).join('、'));
  const hiFree = g('LINEBUF') - a.size;
  o.push('');
  o.push(`**本体の終わりと行の入れ物の間**: ${hex(a.size)}〜${hex(g('LINEBUF') - 1)}(${hiFree} バイト)。`);
  o.push('');
  const memTop = b.mz80b ? '「データファイルの入れ物 FF00h〜FFFFh」(LIMIT MAX より上)' : '';
  o.push('**BASIC で使える RAM**: プログラムと変数は ' + hex(textStart) + '〜(LIMIT x で上を決める。SIZE = x − ' + hex(textStart) + ' − 2 − 184)。' +
    'LIMIT の上(最大 FF00h〜)は機械語とデータの置き場。' + (memTop ? ' ' + memTop + '。' : ''));
  o.push('');
  return o.join('\n');
}

function reserved(color, title) {
  const { st, fn } = words(color);
  const o = [];
  o.push('## 予約語');
  o.push('');
  o.push('プログラムの中では、名前は 1 つの符号(中間コード)になって保存される。**文**は 2 バイト(80h と符号)、**関数・演算子**は 1 バイト。LIST はこの符号から名前を戻して出す(REM と DATA の本文、`"` で囲んだ文字列は、符号にせずそのまま持つ)。');
  o.push('');
  o.push('変数名の中に予約語が入っていると、その部分が符号になる(`TOTAL` の `TO` など)。' + (color ? 'COLOR・CCOLOR・BOX・PAINT・CIRCLE が変数名のどこかに入っていると Error 1(MZ-1Z002 も同じ)。' : ''));
  o.push('');
  o.push('### 文(' + st.length + ')');
  o.push('');
  const half = Math.ceil(st.length / 2);
  o.push(table(['符号', '名前', '符号', '名前'], Array.from({ length: half }, (_, i) => {
    const a = st[i], b = st[i + half];
    return ['80h ' + hex(a.code, 2), '`' + a.n + '`' + (a.color ? '(COLOR のみ)' : ''), b ? '80h ' + hex(b.code, 2) : '', b ? '`' + b.n + '`' + (b.color ? '(COLOR のみ)' : '') : ''];
  })));
  o.push('');
  const unused = [];
  for (let i = 0; i < (color ? 0x68 : 0x40); i++) if (!ST[i] && !(color && ST2[i])) unused.push(hex(0x80 + i, 2));
  o.push('使っていない文の符号: ' + unused.join(' ') + '(文字として打ったときに現れることはない)。');
  o.push('');
  o.push('### 関数・演算子(' + fn.length + ')');
  o.push('');
  const h2 = Math.ceil(fn.length / 2);
  o.push(table(['符号', '名前', '符号', '名前'], Array.from({ length: h2 }, (_, i) => {
    const a = fn[i], b = fn[i + h2];
    return [hex(a.code, 2), '`' + a.n + '`', b ? hex(b.code, 2) : '', b ? '`' + b.n + '`' : ''];
  })));
  o.push('');
  o.push('`(` で終わる名前(`LEFT$(` など)は、かっこまでが予約語。`><` `<>` `=<` `<=` `=>` `>=` `>` `<` は比べる演算子。');
  o.push('');
  return o.join('\n');
}

function manual(title, keys, color, extra) {
  const decl = declared();
  const o = [];
  o.push(`# ${title} マニュアル(予約語・アドレス・空き領域)`);
  o.push('');
  o.push('`tools/mkmanual.js` が、ソースとアセンブルした結果から作ります(手で直さないでください)。起動画面は `Ver 1.2`。');
  o.push('');
  o.push(reserved(color, title));
  o.push('## メモリの使い方');
  o.push('');
  for (const k of keys) o.push(section(k, decl));
  if (extra) o.push(extra);
  o.push('## 確かめ方');
  o.push('');
  o.push('- 表の変数の番地は、アセンブラのラベル一覧(`z80as -l`)から取っている。大きさは、ソースの宣言の注釈の最初の数(`; 2: ...` の 2)。');
  o.push('- 空き領域は、宣言されている変数と場所の決まったものを引き、試験の実行中に BASIC が書いた番地(`probe/wtrace.js` で `probe/writes.json` に集めたもの)も引いた残り。試験で走らない経路(スタックの伸びすぎ、まれなエラー)は数えていない。確かなのは、本体の 0000h〜終わりと、LIMIT の上(機械語の置き場)。');
  o.push('- 本物の MZ-1Z001 / MZ-1Z002 / SB-5520 との場所の違いは、`basic2k/NOTES.md` に書いてある。');
  o.push('');
  return o.join('\n');
}

fs.mkdirSync(ROOT + '/manual', { recursive: true });
const sdNote = '';
fs.writeFileSync(ROOT + '/manual/MANUAL_2KBASIC.md', manual('2K BASIC', ['k1', 'k1sd'], 0));
fs.writeFileSync(ROOT + '/manual/MANUAL_2KCOLOR.md', manual('2K COLOR BASIC', ['k2', 'k2sd'], 1));
fs.writeFileSync(ROOT + '/manual/MANUAL_2K80B.md', manual('2K BASIC 80B', ['kb'], 0));
console.log('basic2k/manual/*.md written');
