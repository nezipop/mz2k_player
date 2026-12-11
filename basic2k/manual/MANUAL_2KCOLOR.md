# 2K COLOR BASIC マニュアル(予約語・アドレス・空き領域)

`tools/mkmanual.js` が、ソースとアセンブルした結果から作ります(手で直さないでください)。起動画面は `Ver 1.2`。

## 予約語

プログラムの中では、名前は 1 つの符号(中間コード)になって保存される。**文**は 2 バイト(80h と符号)、**関数・演算子**は 1 バイト。LIST はこの符号から名前を戻して出す(REM と DATA の本文、`"` で囲んだ文字列は、符号にせずそのまま持つ)。

変数名の中に予約語が入っていると、その部分が符号になる(`TOTAL` の `TO` など)。COLOR・CCOLOR・BOX・PAINT・CIRCLE が変数名のどこかに入っていると Error 1(MZ-1Z002 も同じ)。

### 文(63)

| 符号 | 名前 | 符号 | 名前 |
|---|---|---|---|
| 80h 80h | `REM` | 80h A2h | `ROPEN` |
| 80h 81h | `DATA` | 80h A3h | `CLOSE` |
| 80h 82h | `DEF KEY(` | 80h A4h | `MON` |
| 80h 84h | `READ` | 80h A5h | `LIMIT` |
| 80h 85h | `LIST` | 80h A6h | `CONT` |
| 80h 86h | `RUN` | 80h A7h | `GET` |
| 80h 87h | `NEW` | 80h A8h | `INP@` |
| 80h 88h | `PRINT` | 80h A9h | `OUT@` |
| 80h 89h | `LET` | 80h AAh | `CURSOR` |
| 80h 8Ah | `FOR` | 80h ABh | `SET` |
| 80h 8Bh | `IF` | 80h ACh | `RESET` |
| 80h 8Ch | `THEN` | 80h ADh | `LINE` |
| 80h 8Dh | `GOTO` | 80h AEh | `BLINE` |
| 80h 8Eh | `GOSUB` | 80h AFh | `CONSOLE` |
| 80h 8Fh | `RETURN` | 80h B0h | `GRAPH` |
| 80h 90h | `NEXT` | 80h B1h | `POSITION` |
| 80h 91h | `STOP` | 80h B2h | `PATTERN` |
| 80h 92h | `END` | 80h B3h | `AUTO` |
| 80h 94h | `ON` | 80h B5h | `IMAGE/P` |
| 80h 95h | `LOAD` | 80h B6h | `COPY/P` |
| 80h 96h | `SAVE` | 80h B7h | `PAGE/P` |
| 80h 97h | `VERIFY` | 80h B9h | `BOOT` |
| 80h 98h | `POKE` | 80h BAh | `KLIST` |
| 80h 99h | `DIM` | 80h BBh | `CHANGE` |
| 80h 9Ah | `DEF FN` | 80h BCh | `COLOR`(COLOR のみ) |
| 80h 9Bh | `INPUT` | 80h BDh | `CCOLOR`(COLOR のみ) |
| 80h 9Ch | `RESTORE` | 80h BEh | `REW` |
| 80h 9Dh | `CLR` | 80h BFh | `FAST` |
| 80h 9Eh | `MUSIC` | 80h E4h | `BOX`(COLOR のみ) |
| 80h 9Fh | `TEMPO` | 80h E5h | `PAINT`(COLOR のみ) |
| 80h A0h | `USR(` | 80h E6h | `CIRCLE`(COLOR のみ) |
| 80h A1h | `WOPEN` |  |  |

使っていない文の符号: 83h 93h B4h B8h C0h C1h C2h C3h C4h C5h C6h C7h C8h C9h CAh CBh CCh CDh CEh CFh D0h D1h D2h D3h D4h D5h D6h D7h D8h D9h DAh DBh DCh DDh DEh DFh E0h E1h E2h E3h E7h(文字として打ったときに現れることはない)。

### 関数・演算子(39)

| 符号 | 名前 | 符号 | 名前 |
|---|---|---|---|
| 83h | `><` | AAh | `SPACE$(` |
| 84h | `<>` | ABh | `SIZE` |
| 85h | `=<` | AFh | `STRING$(` |
| 86h | `<=` | B0h | `POINT(` |
| 87h | `=>` | B1h | `CHARACTER$(` |
| 88h | `>=` | B2h | `CSR` |
| 8Ah | `>` | B3h | `POS` |
| 8Bh | `<` | C0h | `RND(` |
| 9Eh | `TO` | C1h | `SIN(` |
| 9Fh | `STEP` | C2h | `COS(` |
| A0h | `LEFT$(` | C3h | `TAN(` |
| A1h | `RIGHT$(` | C4h | `ATN(` |
| A2h | `MID$(` | C5h | `EXP(` |
| A3h | `LEN(` | C6h | `INT(` |
| A4h | `CHR$(` | C7h | `LOG(` |
| A5h | `STR$(` | C8h | `LN(` |
| A6h | `ASC(` | C9h | `ABS(` |
| A7h | `VAL(` | CAh | `SGN(` |
| A8h | `PEEK(` | CBh | `SQR(` |
| A9h | `TAB(` |  |  |

`(` で終わる名前(`LEFT$(` など)は、かっこまでが予約語。`><` `<>` `=<` `<=` `=>` `>=` `>` `<` は比べる演算子。

## メモリの使い方

### 2K COLOR BASIC

- 出力: `out/2KBASICC.mzt`
- 本体: 0000h〜5B2Eh(23343 バイト。0000h に置いて 0000h から始める)
- 打った行の入れ物(LINEBUF): 5E0Dh〜(最大 5F0Ch まで)
- 作業域(BWORK): 6100h〜655Bh
- Z80 のスタック: 6000h〜60FFh(下へ伸びる。初めの SP = 6100h)
- BASIC のプログラム(TXTTAB): 655Ch〜(起動画面の「39148 Bytes」= 655Ch から FE48h まで。LIMIT MAX = FF00h、そのうち 184 バイトは FOR・GOSUB 用)

#### 使っているアドレス

場所が決まっているもの(本物の MZ-1Z001 に合わせた場所を含む):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1140h | 128 | THDR | テープ / SD のヘッダ(LOAD と 028Eh が置く。本物と同じ場所) |
| 1240h | 160 | DKTAB | F1〜F10 の文字(DEF KEY) |
| 12E0h | 32 | FNTXT | 打った DEF FN の式 |
| 5E0Dh | 256 | LINEBUF | 打った行(画面から読んだ文字。最大 255 文字と 0Dh) |
| 6100h | 256 | CRBUF | 中間コードの 1 行(打った行を変えたもの) |
| 1093h | 40 | BUFER | モニタの 1 行入力(GETL。SD の「DOS FILE:」と MON の名前もここ) |
| 11D1h | 1 | CSRX | カーソルの桁 |
| 11D2h | 1 | CSRY | カーソルの行 |

作業域の変数(ソースの宣言と注釈から。大きさの書いていないものは 1 バイトとして数えている。内容はソースの注釈のままなので英語):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1100h | 2 | SPSV | the caller's SP (at its return address) |
| 1102h | 2 | HLSV |  |
| 1104h | 2 | AFSV |  |
| 1140h | 1 | SAFES |  |
| 1200h | 1 | E8SH | what E8h's top bits are (window / text / 80 columns) |
| 1201h | 1 | LASTK | the key last seen (for repeats) |
| 1202h | 2 | RPT | repeat counter |
| 1204h | 1 | CSRCH | the character under the cursor while it is shown |
| 1205h | 1 | KMODE | key modes: bit 0 graphics, 1 shift lock, 2 kana (one of them; CR ends it), 3 CHANGE (stays), 4 control pictures (CR ends it) |
| 1206h | 1 | TMPC |  |
| 1207h | 1 | WIDTH | 40 / 80 characters a row |
| 1208h | 1 | SCTOP | the scrolling area: first row |
| 1209h | 1 | SCBOT | last row |
| 120Ah | 1 | PASH | what 8255 port A rests at (bit 4: 0 = reversed screen) |
| 120Bh | 2 | KEYP | the function key's text being typed (0: none) |
| 120Dh | 1 | CSRON | the cursor is shown now (it blinks while a key is awaited) |
| 120Eh | 1 | MONF | in MON (the tape's BREAK and CHECK SUM ERROR come back to "*") |
| 1210h | 25 | CONT | 1 = the row goes on from the row above (a long line) |
| 6200h | 2 | TXTEND | after the program's 00 00 |
| 6202h | 2 | LINENO | the line number typed |
| 6204h | 2 | LSTFROM | LIST from |
| 6206h | 2 | LSTTO | LIST to |
| 6208h | 1 | RAWQ | crunching DATA: in quotes |
| 620Ah | 2 | WHERE | STORE: where the line goes |
| 620Ch | 2 | OLDEND | STORE: the end before |
| 620Eh | 5 | CH | h (packed) |
| 6213h | 5 | CKS | ks |
| 6218h | 5 | CKE | ke |
| 621Dh | 2 | CCX | CIRCLE: the centre (signed) |
| 621Fh | 1 | CARC | 1 = an arc |
| 6220h | 8 | FAC | sign, exp lo, exp hi, guard, m0, m1, m2, m3 (8) |
| 6228h | 8 | ARG |  |
| 6230h | 8 | FTMP | product / remainder |
| 6238h | 8 | FTMP2 |  |
| 6240h | 1 | FCNT | loop count |
| 6241h | 4 | NUMACC | FIN: the digits as a 32-bit number while they fit |
| 6245h | 1 | FINBIG | FIN: they did not fit: FAC from there on |
| 6248h | 5 | FPK | a packed number for the helpers |
| 6250h | 5 | FPK2 |  |
| 6258h | 2 | DECEX | decimal exponent (input / output) |
| 625Ah | 2 | TIMES | the seconds (0-43199) when set |
| 625Ch | 2 | TIMC2 | counter 2 when set |
| 6260h | 16 | DIGBUF | digits for output |
| 6270h | 24 | NUMBUF | a number as text (FOUT) |
| 6288h | 1 | FINDOT |  |
| 6289h | 1 | FINDIG |  |
| 6290h | 1 | VALTYP | the last value: 0 number (FAC), 1 string (STRL, STRP) |
| 6291h | 1 | STRL | string length |
| 6292h | 2 | STRP | string address |
| 6294h | 2 | VSP | value stack pointer |
| 6296h | 2 | VAREND | end of the variables (they start at TXTEND) |
| 6298h | 2 | STRTOP | the string space's bottom (it grows down from MEMTOP) |
| 629Ah | 2 | NAME | a variable name being looked for |
| 629Ch | 1 | RELOP | comparison: bit 0 <, bit 1 =, bit 2 > |
| 629Eh | 2 | TXTP | the text pointer, kept while helpers use HL |
| 62A0h | 1 | STR2L |  |
| 62A1h | 2 | STR2P |  |
| 62A3h | 2 | CCY |  |
| 62A5h | 2 | CCR | the radius |
| 62A7h | 1 | CSEC | 1 = O (lines to the ends) |
| 62A8h | 2 | BX1 | BOX's corners |
| 62AAh | 2 | BY1 |  |
| 62ACh | 2 | BX2 |  |
| 62AEh | 1 | BFC | the colour to fill with (FFh: none) |
| 62AFh | 1 | BKEEP | 1 = the position pointer left as it was ("F" with no colour, as MZ-1Z002) |
| 62B0h | 1 | RUNFLG | 0 = a typed line, 1 = running the program |
| 62B1h | 2 | CURLIN | the line running |
| 62B3h | 2 | CURPTR | its address |
| 62B5h | 2 | CSP | the control stack (FOR / GOSUB) pointer |
| 62B7h | 2 | CONTP | CONT: the text pointer (0 = cannot continue) |
| 62B9h | 2 | CONTL | CONT: the line's address |
| 62BBh | 2 | DATAP | READ: the next DATA item (0 = look for a DATA from the start) |
| 62BDh | 1 | NFOR | FORs open |
| 62BEh | 1 | NGOSUB | GOSUBs open |
| 62BFh | 2 | FORVAR | FOR / NEXT: the variable's value address |
| 62C2h | 2 | NXTTXT |  |
| 62C4h | 2 | FRM | the FOR frame's start |
| 62C6h | 2 | ARYEND | the arrays are from VAREND to here |
| 62C8h | 1 | DIMN | DIM: dimensions |
| 62C9h | 8 | DIMS | DIM / an element: the sizes or indices (up to 4 dimensions) |
| 62D2h | 2 | ASIZE |  |
| 62D4h | 2 | GCLIM | GC: strings below this are not moved yet |
| 62D6h | 2 | GCTOP | GC: the new top |
| 62D8h | 2 | GCBEST | GC: the highest string found |
| 62DAh | 1 | GCLEN |  |
| 62DBh | 1 | INPCOL | INPUT: the column the answer starts at |
| 62DCh | 2 | INPTXT | INPUT: the program text pointer |
| 62DEh | 2 | INPP | INPUT: the answer pointer (0 = ask again) |
| 62E0h | 2 | GCNEW |  |
| 62EAh | 1 | PDEV | 1 = PRINT / LIST go to the printer |
| 62EBh | 1 | PCOL | the printer's column (for "," and TAB) |
| 62ECh | 1 | GCOL | COLOR's colour (0-7) |
| 62EDh | 1 | GWM | COLOR's W (0: over, 1: on top) |
| 62EEh | 1 | DCOL | this statement's colour |
| 62EFh | 1 | DWM | this statement's W |
| 62F0h | 1 | PATF | 1 = PATTERN (its 0 bits clear) |
| 62F1h | 1 | CF5 | what F5h holds (text colour, bit 3: graphics in front) |
| 62F2h | 2 | BY2 |  |
| 62F4h | 1 | PBLK | PAINT: the colours it stops at (bit n = colour n) |
| 6300h | 252 | VSTK | the value stack |
| 6325h | 5 | CT1 | [in VSTK] |
| 632Ah | 1 | CBIG | 1 = h > 1 (x shrunk, not y) [in VSTK] |
| 632Dh | 2 | CSX | the arc's ends (shrunk, y up) [in VSTK] |
| 632Fh | 2 | CSY | [in VSTK] |
| 6331h | 2 | CEX | [in VSTK] |
| 6333h | 2 | CEY | [in VSTK] |
| 6335h | 3 | CKYS | their places round the circle (octant, place + 8000h, high byte first) [in VSTK] |
| 6338h | 3 | CKYE | [in VSTK] |
| 633Bh | 3 | CKYT | [in VSTK] |
| 633Eh | 2 | CMX | the circle's x, y, d [in VSTK] |
| 6340h | 2 | CMY | [in VSTK] |
| 6342h | 2 | CMD | [in VSTK] |
| 6344h | 2 | CP1 | the two points this step: (CMX, scaled CMY) and (CMY, scaled CMX), shrunk [in VSTK] |
| 6346h | 2 | CP2 | [in VSTK] |
| 6348h | 2 | CP3 | [in VSTK] |
| 634Ah | 2 | CP4 | [in VSTK] |
| 634Ch | 2 | CTX | CENDP: x a moment [in VSTK] |
| 634Eh | 2 | CHH | h x 256 (or 256 / h), rounded [in VSTK] |
| 6350h | 2 | SADR | SPAN: the first byte [in VSTK] |
| 6352h | 1 | SFM | its bits [in VSTK] |
| 6353h | 1 | SLM | the last byte's bits [in VSTK] |
| 6354h | 1 | SN | bytes after the first [in VSTK] |
| 6355h | 1 | SPS | the pages to set / clear [in VSTK] |
| 6356h | 1 | SPC | [in VSTK] |
| 6357h | 2 | PSP | its seeds (x 2, y 1) from the arrays' end up [in VSTK] |
| 6359h | 2 | PXL | the row being filled [in VSTK] |
| 635Bh | 2 | PXR | [in VSTK] |
| 635Dh | 1 | PY | [in VSTK] |
| 635Eh | 2 | PXMAX | 319 / 639 [in VSTK] |
| 6360h | 1 | PRUN | [in VSTK] |
| 6361h | 1 | FQY | FILLQ: the row last (FFh: none) [in VSTK] |
| 6362h | 2 | FQB | its address [in VSTK] |
| 6364h | 2 | FQA | the byte FILLQ read last (0: none) [in VSTK] |
| 6366h | 1 | FQK | its dots of the colours PAINT stops at [in VSTK] |
| 6367h | 6 | FQP | its pages 1-3 and their complements [in VSTK] |
| 636Dh | 1 | BDLY | BOX F: the wait a row [in VSTK] |
| 636Eh | 1 | PGN | PAINT: GRES before it (1 = GN) [in VSTK] |
| 6380h | 8 | COCT | an arc: each octant 0 = off it, 1 = on it, 2 = an end in it (look at the place) [in VSTK] |
| 6388h | 4 | CQF | CPT4: each quadrant 0 skip, 1 draw, 2 look [in VSTK] |
| 638Ch | 1 | CWR | an arc: 1 = not wrapped (ks <= ke) [in VSTK] |
| 638Dh | 2 | KSU | the ends' places + 8000h [in VSTK] |
| 638Fh | 2 | KEU | [in VSTK] |
| 63FCh | 1 | VSTKE |  |
| 6400h | 1 | MT1 | 5-byte temporaries |
| 6405h | 5 | MT2 |  |
| 640Ah | 5 | MT3 |  |
| 640Fh | 5 | MT4 |  |
| 6414h | 5 | MT5 |  |
| 6419h | 2 | MEXP |  |
| 641Bh | 1 | MSGN |  |
| 641Ch | 1 | MFLG |  |
| 641Dh | 5 | RNDST | the RND state: the last number (packed) |
| 64B0h | 2 | TSUM | checksum |
| 64B2h | 17 | TNAME | the name asked for (0Dh at the end; first byte 0Dh = any) |
| 64C3h | 1 | TMODE | 0 LOAD, 1 VERIFY |
| 64C4h | 2 | TTXT | the text pointer during tape work |
| 64C6h | 2 | MTOPV | the top of the BASIC's memory (LIMIT), at most MEMTOP |
| 64C8h | 1 | TMRKN |  |
| 64C9h | 1 | TMSAVE |  |
| 64CAh | 1 | TWB |  |
| 64CBh | 2 | RDSP | the stack in 028Eh (0: not in it) |
| 64D0h | 1 | GRES | graphics resolution: 0 = 640 x 200 (GH), 1 = 320 x 200 (GN) |
| 64D1h | 1 | GSHOW | the pages shown (F6h) |
| 64D2h | 1 | GIN | the input page (1-3) |
| 64D3h | 2 | POSH | the position pointer |
| 64D5h | 2 | POSV |  |
| 64D8h | 2 | LX1 | LINE: the segment's points |
| 64DAh | 2 | LY1 |  |
| 64DCh | 2 | LX2 |  |
| 64DEh | 2 | LY2 |  |
| 64E0h | 2 | LDX | the major / minor lengths |
| 64E2h | 2 | LDY |  |
| 64E4h | 2 | LERR |  |
| 64E6h | 1 | LSTEP | the minor axis' step: 1 / FFh |
| 64E7h | 1 | LMODE | 1 set (LINE), 0 reset (BLINE); PATTERN / SET too |
| 64E8h | 1 | PN | PATTERN: the rows a column (signed) |
| 64E9h | 1 | PCNT |  |
| 64EAh | 2 | PY0 |  |
| 64ECh | 2 | PSTR |  |
| 64EEh | 1 | PLEN |  |
| 64F0h | 1 | GLAST | the key GET saw last |
| 64F1h | 1 | GETCH | its character as a string |
| 64F4h | 78 | DFNTAB | the parameter's letter (0 = not defined), where the expression is |
| 6542h | 1 | FNDEP | calls inside each other now |
| 6543h | 2 | FNTP | FNTXT's free place |
| 6545h | 1 | MTEMPO | the tempo 1-7 |
| 6546h | 1 | MLEN | the length (0-9) a note without one takes (it stays from the last note given one) |
| 6547h | 1 | MOCT | the octave of the note being read: 0 low, 1 middle, 2 high |
| 6548h | 1 | MSHP | # seen |
| 6549h | 1 | MREST | the note is a rest |
| 654Ah | 1 | MTONE |  |
| 654Bh | 1 | MNOTE |  |
| 654Ch | 2 | CSBASE | FOR / GOSUB frames from here (the top of the BASIC's memory, MTOPV) ... |
| 654Eh | 2 | CSEND | ... up to here (the LIMIT: 184 bytes, as MZ-1Z001 keeps there) |
| 6550h | 2 | MCNT | characters left to play (MELDY: FFFFh) |
| 6552h | 1 | DATAL | DATAP is a line address to look from (1) / a pointer into a DATA (0) |
| 6553h | 1 | TIMEB | AM (0) / PM (1) when set |

#### 空き領域(使われていない番地)

機械語を置く場所、または本体を書き換えるときの余地。ソースに書いてある変数の残りから数え、さらに**試験を全部走らせたとき(`test/basic2k_*_test.js`)に BASIC が書いた番地を除いた**もの。試験が通らない使い方(まれな文や、エラーの経路)で書く番地は、まだ数えていないかもしれません(下の「確かめ方」を見てください)。

**モニタの作業域(1000h〜12FFh。本物の MZ-1Z001 ではモニタが使う所。本物用の機械語ソフトが自分で使うことがある)**: 1000h〜1092h(147)、10BBh〜10FFh(69)、1106h〜113Fh(58)、11C0h〜11D0h(17)、11D3h〜11FFh(45)、1229h〜123Fh(23)

**BASIC の作業域(6100h〜655Bh)**: 63FDh〜63FFh(3)、6401h〜6404h(4)、6422h〜64AFh(142)、64CDh〜64CFh(3)、64F2h〜64F3h(2)、6554h〜655Bh(8)

**本体の中の空き(「そのためにあけてある所」。0003h〜0FFFh。モニタの入口の番地を動かさないために、コードの間にある隙間)**: 0034h〜0037h(4)、01D3h〜028Dh(187)、0547h〜0561h(27)、05EAh〜05F2h(9)、05F6h〜05FCh(7)、067Eh〜06A1h(36)、082Eh〜0831h(4)、08A5h〜08B4h(16)、08C0h〜08C3h(4)、0948h〜0951h(10)、0A20h〜0A2Dh(14)、0C20h〜0C28h(9)、0E49h〜0E4Fh(7)、0E53h〜0E5Dh(11)、0EA1h〜0EA8h(8)、0F0Bh〜0F13h(9)、0F17h〜0F21h(11)

**本体の終わりと行の入れ物の間**: 5B2Fh〜5E0Ch(734 バイト)。

**BASIC で使える RAM**: プログラムと変数は 655Ch〜(LIMIT x で上を決める。SIZE = x − 655Ch − 2 − 184)。LIMIT の上(最大 FF00h〜)は機械語とデータの置き場。

### 2K COLOR BASIC SD(SD 版)

- 出力: `out/2KBASICCSD.mzt`
- 本体: 0000h〜5C00h(23553 バイト。0000h に置いて 0000h から始める)
- 打った行の入れ物(LINEBUF): 5E0Dh〜(最大 5F0Ch まで)
- 作業域(BWORK): 6100h〜655Bh
- Z80 のスタック: 6000h〜60FFh(下へ伸びる。初めの SP = 6100h)
- BASIC のプログラム(TXTTAB): 655Ch〜(起動画面の「39148 Bytes」= 655Ch から FE48h まで。LIMIT MAX = FF00h、そのうち 184 バイトは FOR・GOSUB 用)

#### 使っているアドレス

場所が決まっているもの(本物の MZ-1Z001 に合わせた場所を含む):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1140h | 128 | THDR | テープ / SD のヘッダ(LOAD と 028Eh が置く。本物と同じ場所) |
| 1240h | 160 | DKTAB | F1〜F10 の文字(DEF KEY) |
| 12E0h | 32 | FNTXT | 打った DEF FN の式 |
| 5E0Dh | 256 | LINEBUF | 打った行(画面から読んだ文字。最大 255 文字と 0Dh) |
| 6100h | 256 | CRBUF | 中間コードの 1 行(打った行を変えたもの) |
| 1093h | 40 | BUFER | モニタの 1 行入力(GETL。SD の「DOS FILE:」と MON の名前もここ) |
| 11D1h | 1 | CSRX | カーソルの桁 |
| 11D2h | 1 | CSRY | カーソルの行 |

作業域の変数(ソースの宣言と注釈から。大きさの書いていないものは 1 バイトとして数えている。内容はソースの注釈のままなので英語):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1100h | 2 | SPSV | the caller's SP (at its return address) |
| 1102h | 2 | HLSV |  |
| 1104h | 2 | AFSV |  |
| 1140h | 1 | SAFES |  |
| 1200h | 1 | E8SH | what E8h's top bits are (window / text / 80 columns) |
| 1201h | 1 | LASTK | the key last seen (for repeats) |
| 1202h | 2 | RPT | repeat counter |
| 1204h | 1 | CSRCH | the character under the cursor while it is shown |
| 1205h | 1 | KMODE | key modes: bit 0 graphics, 1 shift lock, 2 kana (one of them; CR ends it), 3 CHANGE (stays), 4 control pictures (CR ends it) |
| 1206h | 1 | TMPC |  |
| 1207h | 1 | WIDTH | 40 / 80 characters a row |
| 1208h | 1 | SCTOP | the scrolling area: first row |
| 1209h | 1 | SCBOT | last row |
| 120Ah | 1 | PASH | what 8255 port A rests at (bit 4: 0 = reversed screen) |
| 120Bh | 2 | KEYP | the function key's text being typed (0: none) |
| 120Dh | 1 | CSRON | the cursor is shown now (it blinks while a key is awaited) |
| 120Eh | 1 | MONF | in MON (the tape's BREAK and CHECK SUM ERROR come back to "*") |
| 1210h | 25 | CONT | 1 = the row goes on from the row above (a long line) |
| 6200h | 2 | TXTEND | after the program's 00 00 |
| 6202h | 2 | LINENO | the line number typed |
| 6204h | 2 | LSTFROM | LIST from |
| 6206h | 2 | LSTTO | LIST to |
| 6208h | 1 | RAWQ | crunching DATA: in quotes |
| 620Ah | 2 | WHERE | STORE: where the line goes |
| 620Ch | 2 | OLDEND | STORE: the end before |
| 620Eh | 5 | CH | h (packed) |
| 6213h | 5 | CKS | ks |
| 6218h | 5 | CKE | ke |
| 621Dh | 2 | CCX | CIRCLE: the centre (signed) |
| 621Fh | 1 | CARC | 1 = an arc |
| 6220h | 8 | FAC | sign, exp lo, exp hi, guard, m0, m1, m2, m3 (8) |
| 6228h | 8 | ARG |  |
| 6230h | 8 | FTMP | product / remainder |
| 6238h | 8 | FTMP2 |  |
| 6240h | 1 | FCNT | loop count |
| 6241h | 4 | NUMACC | FIN: the digits as a 32-bit number while they fit |
| 6245h | 1 | FINBIG | FIN: they did not fit: FAC from there on |
| 6248h | 5 | FPK | a packed number for the helpers |
| 6250h | 5 | FPK2 |  |
| 6258h | 2 | DECEX | decimal exponent (input / output) |
| 625Ah | 2 | TIMES | the seconds (0-43199) when set |
| 625Ch | 2 | TIMC2 | counter 2 when set |
| 6260h | 16 | DIGBUF | digits for output |
| 6270h | 24 | NUMBUF | a number as text (FOUT) |
| 6288h | 1 | FINDOT |  |
| 6289h | 1 | FINDIG |  |
| 6290h | 1 | VALTYP | the last value: 0 number (FAC), 1 string (STRL, STRP) |
| 6291h | 1 | STRL | string length |
| 6292h | 2 | STRP | string address |
| 6294h | 2 | VSP | value stack pointer |
| 6296h | 2 | VAREND | end of the variables (they start at TXTEND) |
| 6298h | 2 | STRTOP | the string space's bottom (it grows down from MEMTOP) |
| 629Ah | 2 | NAME | a variable name being looked for |
| 629Ch | 1 | RELOP | comparison: bit 0 <, bit 1 =, bit 2 > |
| 629Eh | 2 | TXTP | the text pointer, kept while helpers use HL |
| 62A0h | 1 | STR2L |  |
| 62A1h | 2 | STR2P |  |
| 62A3h | 2 | CCY |  |
| 62A5h | 2 | CCR | the radius |
| 62A7h | 1 | CSEC | 1 = O (lines to the ends) |
| 62A8h | 2 | BX1 | BOX's corners |
| 62AAh | 2 | BY1 |  |
| 62ACh | 2 | BX2 |  |
| 62AEh | 1 | BFC | the colour to fill with (FFh: none) |
| 62AFh | 1 | BKEEP | 1 = the position pointer left as it was ("F" with no colour, as MZ-1Z002) |
| 62B0h | 1 | RUNFLG | 0 = a typed line, 1 = running the program |
| 62B1h | 2 | CURLIN | the line running |
| 62B3h | 2 | CURPTR | its address |
| 62B5h | 2 | CSP | the control stack (FOR / GOSUB) pointer |
| 62B7h | 2 | CONTP | CONT: the text pointer (0 = cannot continue) |
| 62B9h | 2 | CONTL | CONT: the line's address |
| 62BBh | 2 | DATAP | READ: the next DATA item (0 = look for a DATA from the start) |
| 62BDh | 1 | NFOR | FORs open |
| 62BEh | 1 | NGOSUB | GOSUBs open |
| 62BFh | 2 | FORVAR | FOR / NEXT: the variable's value address |
| 62C2h | 2 | NXTTXT |  |
| 62C4h | 2 | FRM | the FOR frame's start |
| 62C6h | 2 | ARYEND | the arrays are from VAREND to here |
| 62C8h | 1 | DIMN | DIM: dimensions |
| 62C9h | 8 | DIMS | DIM / an element: the sizes or indices (up to 4 dimensions) |
| 62D2h | 2 | ASIZE |  |
| 62D4h | 2 | GCLIM | GC: strings below this are not moved yet |
| 62D6h | 2 | GCTOP | GC: the new top |
| 62D8h | 2 | GCBEST | GC: the highest string found |
| 62DAh | 1 | GCLEN |  |
| 62DBh | 1 | INPCOL | INPUT: the column the answer starts at |
| 62DCh | 2 | INPTXT | INPUT: the program text pointer |
| 62DEh | 2 | INPP | INPUT: the answer pointer (0 = ask again) |
| 62E0h | 2 | GCNEW |  |
| 62EAh | 1 | PDEV | 1 = PRINT / LIST go to the printer |
| 62EBh | 1 | PCOL | the printer's column (for "," and TAB) |
| 62ECh | 1 | GCOL | COLOR's colour (0-7) |
| 62EDh | 1 | GWM | COLOR's W (0: over, 1: on top) |
| 62EEh | 1 | DCOL | this statement's colour |
| 62EFh | 1 | DWM | this statement's W |
| 62F0h | 1 | PATF | 1 = PATTERN (its 0 bits clear) |
| 62F1h | 1 | CF5 | what F5h holds (text colour, bit 3: graphics in front) |
| 62F2h | 2 | BY2 |  |
| 62F4h | 1 | PBLK | PAINT: the colours it stops at (bit n = colour n) |
| 6300h | 252 | VSTK | the value stack |
| 6325h | 5 | CT1 | [in VSTK] |
| 632Ah | 1 | CBIG | 1 = h > 1 (x shrunk, not y) [in VSTK] |
| 632Dh | 2 | CSX | the arc's ends (shrunk, y up) [in VSTK] |
| 632Fh | 2 | CSY | [in VSTK] |
| 6331h | 2 | CEX | [in VSTK] |
| 6333h | 2 | CEY | [in VSTK] |
| 6335h | 3 | CKYS | their places round the circle (octant, place + 8000h, high byte first) [in VSTK] |
| 6338h | 3 | CKYE | [in VSTK] |
| 633Bh | 3 | CKYT | [in VSTK] |
| 633Eh | 2 | CMX | the circle's x, y, d [in VSTK] |
| 6340h | 2 | CMY | [in VSTK] |
| 6342h | 2 | CMD | [in VSTK] |
| 6344h | 2 | CP1 | the two points this step: (CMX, scaled CMY) and (CMY, scaled CMX), shrunk [in VSTK] |
| 6346h | 2 | CP2 | [in VSTK] |
| 6348h | 2 | CP3 | [in VSTK] |
| 634Ah | 2 | CP4 | [in VSTK] |
| 634Ch | 2 | CTX | CENDP: x a moment [in VSTK] |
| 634Eh | 2 | CHH | h x 256 (or 256 / h), rounded [in VSTK] |
| 6350h | 2 | SADR | SPAN: the first byte [in VSTK] |
| 6352h | 1 | SFM | its bits [in VSTK] |
| 6353h | 1 | SLM | the last byte's bits [in VSTK] |
| 6354h | 1 | SN | bytes after the first [in VSTK] |
| 6355h | 1 | SPS | the pages to set / clear [in VSTK] |
| 6356h | 1 | SPC | [in VSTK] |
| 6357h | 2 | PSP | its seeds (x 2, y 1) from the arrays' end up [in VSTK] |
| 6359h | 2 | PXL | the row being filled [in VSTK] |
| 635Bh | 2 | PXR | [in VSTK] |
| 635Dh | 1 | PY | [in VSTK] |
| 635Eh | 2 | PXMAX | 319 / 639 [in VSTK] |
| 6360h | 1 | PRUN | [in VSTK] |
| 6361h | 1 | FQY | FILLQ: the row last (FFh: none) [in VSTK] |
| 6362h | 2 | FQB | its address [in VSTK] |
| 6364h | 2 | FQA | the byte FILLQ read last (0: none) [in VSTK] |
| 6366h | 1 | FQK | its dots of the colours PAINT stops at [in VSTK] |
| 6367h | 6 | FQP | its pages 1-3 and their complements [in VSTK] |
| 636Dh | 1 | BDLY | BOX F: the wait a row [in VSTK] |
| 636Eh | 1 | PGN | PAINT: GRES before it (1 = GN) [in VSTK] |
| 6380h | 8 | COCT | an arc: each octant 0 = off it, 1 = on it, 2 = an end in it (look at the place) [in VSTK] |
| 6388h | 4 | CQF | CPT4: each quadrant 0 skip, 1 draw, 2 look [in VSTK] |
| 638Ch | 1 | CWR | an arc: 1 = not wrapped (ks <= ke) [in VSTK] |
| 638Dh | 2 | KSU | the ends' places + 8000h [in VSTK] |
| 638Fh | 2 | KEU | [in VSTK] |
| 63FCh | 1 | VSTKE |  |
| 6400h | 1 | MT1 | 5-byte temporaries |
| 6405h | 5 | MT2 |  |
| 640Ah | 5 | MT3 |  |
| 640Fh | 5 | MT4 |  |
| 6414h | 5 | MT5 |  |
| 6419h | 2 | MEXP |  |
| 641Bh | 1 | MSGN |  |
| 641Ch | 1 | MFLG |  |
| 641Dh | 5 | RNDST | the RND state: the last number (packed) |
| 64B0h | 2 | TSUM | checksum |
| 64B2h | 17 | TNAME | the name asked for (0Dh at the end; first byte 0Dh = any) |
| 64C3h | 1 | TMODE | 0 LOAD, 1 VERIFY |
| 64C4h | 2 | TTXT | the text pointer during tape work |
| 64C6h | 2 | MTOPV | the top of the BASIC's memory (LIMIT), at most MEMTOP |
| 64C8h | 1 | TMRKN |  |
| 64C9h | 1 | TMSAVE |  |
| 64CAh | 1 | TWB |  |
| 64CBh | 2 | RDSP | the stack in 028Eh (0: not in it) |
| 64D0h | 1 | GRES | graphics resolution: 0 = 640 x 200 (GH), 1 = 320 x 200 (GN) |
| 64D1h | 1 | GSHOW | the pages shown (F6h) |
| 64D2h | 1 | GIN | the input page (1-3) |
| 64D3h | 2 | POSH | the position pointer |
| 64D5h | 2 | POSV |  |
| 64D8h | 2 | LX1 | LINE: the segment's points |
| 64DAh | 2 | LY1 |  |
| 64DCh | 2 | LX2 |  |
| 64DEh | 2 | LY2 |  |
| 64E0h | 2 | LDX | the major / minor lengths |
| 64E2h | 2 | LDY |  |
| 64E4h | 2 | LERR |  |
| 64E6h | 1 | LSTEP | the minor axis' step: 1 / FFh |
| 64E7h | 1 | LMODE | 1 set (LINE), 0 reset (BLINE); PATTERN / SET too |
| 64E8h | 1 | PN | PATTERN: the rows a column (signed) |
| 64E9h | 1 | PCNT |  |
| 64EAh | 2 | PY0 |  |
| 64ECh | 2 | PSTR |  |
| 64EEh | 1 | PLEN |  |
| 64F0h | 1 | GLAST | the key GET saw last |
| 64F1h | 1 | GETCH | its character as a string |
| 64F4h | 78 | DFNTAB | the parameter's letter (0 = not defined), where the expression is |
| 6542h | 1 | FNDEP | calls inside each other now |
| 6543h | 2 | FNTP | FNTXT's free place |
| 6545h | 1 | MTEMPO | the tempo 1-7 |
| 6546h | 1 | MLEN | the length (0-9) a note without one takes (it stays from the last note given one) |
| 6547h | 1 | MOCT | the octave of the note being read: 0 low, 1 middle, 2 high |
| 6548h | 1 | MSHP | # seen |
| 6549h | 1 | MREST | the note is a rest |
| 654Ah | 1 | MTONE |  |
| 654Bh | 1 | MNOTE |  |
| 654Ch | 2 | CSBASE | FOR / GOSUB frames from here (the top of the BASIC's memory, MTOPV) ... |
| 654Eh | 2 | CSEND | ... up to here (the LIMIT: 184 bytes, as MZ-1Z001 keeps there) |
| 6550h | 2 | MCNT | characters left to play (MELDY: FFFFh) |
| 6552h | 1 | DATAL | DATAP is a line address to look from (1) / a pointer into a DATA (0) |
| 6553h | 1 | TIMEB | AM (0) / PM (1) when set |

#### 空き領域(使われていない番地)

機械語を置く場所、または本体を書き換えるときの余地。ソースに書いてある変数の残りから数え、さらに**試験を全部走らせたとき(`test/basic2k_*_test.js`)に BASIC が書いた番地を除いた**もの。試験が通らない使い方(まれな文や、エラーの経路)で書く番地は、まだ数えていないかもしれません(下の「確かめ方」を見てください)。

**モニタの作業域(1000h〜12FFh。本物の MZ-1Z001 ではモニタが使う所。本物用の機械語ソフトが自分で使うことがある)**: 1000h〜1092h(147)、10BBh〜10FFh(69)、1106h〜113Fh(58)、11C0h〜11D0h(17)、11D3h〜11FFh(45)、1229h〜123Fh(23)

**BASIC の作業域(6100h〜655Bh)**: 63FDh〜63FFh(3)、6401h〜6404h(4)、6422h〜64AFh(142)、64CDh〜64CFh(3)、64F2h〜64F3h(2)、6554h〜655Bh(8)

**本体の中の空き(「そのためにあけてある所」。0003h〜0FFFh。モニタの入口の番地を動かさないために、コードの間にある隙間)**: 0034h〜0037h(4)、01D3h〜028Dh(187)、029Fh〜02B1h(19)、0547h〜0561h(27)、05EAh〜05F2h(9)、05F6h〜05FCh(7)、0600h〜0613h(20)、0617h〜0622h(12)、067Eh〜06A1h(36)、082Eh〜0831h(4)、08A5h〜08B4h(16)、08C0h〜08C3h(4)、0948h〜0951h(10)、0A20h〜0A2Dh(14)、0C20h〜0C28h(9)、0E49h〜0E4Fh(7)、0E53h〜0E5Dh(11)、0EA1h〜0EA8h(8)、0F0Bh〜0F13h(9)、0F17h〜0F21h(11)、0F25h〜0F3Eh(26)

**本体の終わりと行の入れ物の間**: 5C01h〜5E0Ch(524 バイト)。

**BASIC で使える RAM**: プログラムと変数は 655Ch〜(LIMIT x で上を決める。SIZE = x − 655Ch − 2 − 184)。LIMIT の上(最大 FF00h〜)は機械語とデータの置き場。

## 確かめ方

- 表の変数の番地は、アセンブラのラベル一覧(`z80as -l`)から取っている。大きさは、ソースの宣言の注釈の最初の数(`; 2: ...` の 2)。
- 空き領域は、宣言されている変数と場所の決まったものを引き、試験の実行中に BASIC が書いた番地(`probe/wtrace.js` で `probe/writes.json` に集めたもの)も引いた残り。試験で走らない経路(スタックの伸びすぎ、まれなエラー)は数えていない。確かなのは、本体の 0000h〜終わりと、LIMIT の上(機械語の置き場)。
- 本物の MZ-1Z001 / MZ-1Z002 / SB-5520 との場所の違いは、`basic2k/NOTES.md` に書いてある。
