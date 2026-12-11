# 2K BASIC 80B マニュアル(予約語・アドレス・空き領域)

`tools/mkmanual.js` が、ソースとアセンブルした結果から作ります(手で直さないでください)。起動画面は `Ver 1.2`。

## 予約語

プログラムの中では、名前は 1 つの符号(中間コード)になって保存される。**文**は 2 バイト(80h と符号)、**関数・演算子**は 1 バイト。LIST はこの符号から名前を戻して出す(REM と DATA の本文、`"` で囲んだ文字列は、符号にせずそのまま持つ)。

変数名の中に予約語が入っていると、その部分が符号になる(`TOTAL` の `TO` など)。

### 文(58)

| 符号 | 名前 | 符号 | 名前 |
|---|---|---|---|
| 80h 80h | `REM` | 80h 9Fh | `TEMPO` |
| 80h 81h | `DATA` | 80h A0h | `USR(` |
| 80h 82h | `DEF KEY(` | 80h A1h | `WOPEN` |
| 80h 84h | `READ` | 80h A2h | `ROPEN` |
| 80h 85h | `LIST` | 80h A3h | `CLOSE` |
| 80h 86h | `RUN` | 80h A4h | `MON` |
| 80h 87h | `NEW` | 80h A5h | `LIMIT` |
| 80h 88h | `PRINT` | 80h A6h | `CONT` |
| 80h 89h | `LET` | 80h A7h | `GET` |
| 80h 8Ah | `FOR` | 80h A8h | `INP@` |
| 80h 8Bh | `IF` | 80h A9h | `OUT@` |
| 80h 8Ch | `THEN` | 80h AAh | `CURSOR` |
| 80h 8Dh | `GOTO` | 80h ABh | `SET` |
| 80h 8Eh | `GOSUB` | 80h ACh | `RESET` |
| 80h 8Fh | `RETURN` | 80h ADh | `LINE` |
| 80h 90h | `NEXT` | 80h AEh | `BLINE` |
| 80h 91h | `STOP` | 80h AFh | `CONSOLE` |
| 80h 92h | `END` | 80h B0h | `GRAPH` |
| 80h 94h | `ON` | 80h B1h | `POSITION` |
| 80h 95h | `LOAD` | 80h B2h | `PATTERN` |
| 80h 96h | `SAVE` | 80h B3h | `AUTO` |
| 80h 97h | `VERIFY` | 80h B5h | `IMAGE/P` |
| 80h 98h | `POKE` | 80h B6h | `COPY/P` |
| 80h 99h | `DIM` | 80h B7h | `PAGE/P` |
| 80h 9Ah | `DEF FN` | 80h B9h | `BOOT` |
| 80h 9Bh | `INPUT` | 80h BAh | `KLIST` |
| 80h 9Ch | `RESTORE` | 80h BBh | `CHANGE` |
| 80h 9Dh | `CLR` | 80h BEh | `REW` |
| 80h 9Eh | `MUSIC` | 80h BFh | `FAST` |

使っていない文の符号: 83h 93h B4h B8h BCh BDh(文字として打ったときに現れることはない)。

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

### 2K BASIC 80B

- 出力: `out/2KBASICB.mzt`
- 本体: 0000h〜4CF7h(19704 バイト。0000h に置いて 0000h から始める)
- 打った行の入れ物(LINEBUF): 4D0Dh〜(最大 4E0Ch まで)
- 作業域(BWORK): 4D08h〜515Bh
- Z80 のスタック: 1000h〜11CFh(下へ伸びる。初めの SP = 11D0h。CRBUF と重なる。プログラムを走らせている間は CRBUF の所も使える)
- BASIC のプログラム(TXTTAB): 515Ch〜(起動画面の「44268 Bytes」= 515Ch から FE48h まで。LIMIT MAX = FF00h、そのうち 184 バイトは FOR・GOSUB 用)

#### 使っているアドレス

場所が決まっているもの(本物の MZ-1Z001 に合わせた場所を含む):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1000h | 256 | CRBUF | 中間コードの 1 行(打った行を変えたもの) |
| 1240h | 160 | DKTAB | F1〜F10 の文字(DEF KEY) |
| 12E0h | 32 | FNTXT | 打った DEF FN の式 |
| 4D0Dh | 256 | LINEBUF | 打った行(画面から読んだ文字。最大 255 文字と 0Dh) |
| 5038h | 128 | THDR | テープ / SD のヘッダ(LOAD と 028Eh が置く。本物と同じ場所) |
| 1093h | 40 | BUFER | モニタの 1 行入力(GETL。SD の「DOS FILE:」と MON の名前もここ) |
| 11D1h | 1 | CSRX | カーソルの桁 |
| 11D2h | 1 | CSRY | カーソルの行 |

作業域の変数(ソースの宣言と注釈から。大きさの書いていないものは 1 バイトとして数えている。内容はソースの注釈のままなので英語):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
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
| 4E08h | 2 | TXTEND | after the program's 00 00 |
| 4E0Ah | 2 | LINENO | the line number typed |
| 4E0Ch | 2 | LSTFROM | LIST from |
| 4E0Eh | 2 | LSTTO | LIST to |
| 4E10h | 1 | RAWQ | crunching DATA: in quotes |
| 4E12h | 2 | WHERE | STORE: where the line goes |
| 4E14h | 2 | OLDEND | STORE: the end before |
| 4E28h | 8 | FAC | sign, exp lo, exp hi, guard, m0, m1, m2, m3 (8) |
| 4E30h | 8 | ARG |  |
| 4E38h | 8 | FTMP | product / remainder |
| 4E40h | 8 | FTMP2 |  |
| 4E48h | 1 | FCNT | loop count |
| 4E49h | 4 | NUMACC | FIN: the digits as a 32-bit number while they fit |
| 4E4Dh | 1 | FINBIG | FIN: they did not fit: FAC from there on |
| 4E50h | 5 | FPK | a packed number for the helpers |
| 4E58h | 5 | FPK2 |  |
| 4E60h | 2 | DECEX | decimal exponent (input / output) |
| 4E62h | 2 | TIMES | the seconds (0-43199) when set |
| 4E64h | 2 | TIMC2 | counter 2 when set |
| 4E68h | 16 | DIGBUF | digits for output |
| 4E78h | 24 | NUMBUF | a number as text (FOUT) |
| 4E90h | 1 | FINDOT |  |
| 4E91h | 1 | FINDIG |  |
| 4E98h | 1 | VALTYP | the last value: 0 number (FAC), 1 string (STRL, STRP) |
| 4E99h | 1 | STRL | string length |
| 4E9Ah | 2 | STRP | string address |
| 4E9Ch | 2 | VSP | value stack pointer |
| 4E9Eh | 2 | VAREND | end of the variables (they start at TXTEND) |
| 4EA0h | 2 | STRTOP | the string space's bottom (it grows down from MEMTOP) |
| 4EA2h | 2 | NAME | a variable name being looked for |
| 4EA4h | 1 | RELOP | comparison: bit 0 <, bit 1 =, bit 2 > |
| 4EA6h | 2 | TXTP | the text pointer, kept while helpers use HL |
| 4EA8h | 1 | STR2L |  |
| 4EA9h | 2 | STR2P |  |
| 4EB8h | 1 | RUNFLG | 0 = a typed line, 1 = running the program |
| 4EB9h | 2 | CURLIN | the line running |
| 4EBBh | 2 | CURPTR | its address |
| 4EBDh | 2 | CSP | the control stack (FOR / GOSUB) pointer |
| 4EBFh | 2 | CONTP | CONT: the text pointer (0 = cannot continue) |
| 4EC1h | 2 | CONTL | CONT: the line's address |
| 4EC3h | 2 | DATAP | READ: the next DATA item (0 = look for a DATA from the start) |
| 4EC5h | 1 | NFOR | FORs open |
| 4EC6h | 1 | NGOSUB | GOSUBs open |
| 4EC7h | 2 | FORVAR | FOR / NEXT: the variable's value address |
| 4ECAh | 2 | NXTTXT |  |
| 4ECCh | 2 | FRM | the FOR frame's start |
| 4ECEh | 2 | ARYEND | the arrays are from VAREND to here |
| 4ED0h | 1 | DIMN | DIM: dimensions |
| 4ED1h | 8 | DIMS | DIM / an element: the sizes or indices (up to 4 dimensions) |
| 4EDAh | 2 | ASIZE |  |
| 4EDCh | 2 | GCLIM | GC: strings below this are not moved yet |
| 4EDEh | 2 | GCTOP | GC: the new top |
| 4EE0h | 2 | GCBEST | GC: the highest string found |
| 4EE2h | 1 | GCLEN |  |
| 4EE3h | 1 | INPCOL | INPUT: the column the answer starts at |
| 4EE4h | 2 | INPTXT | INPUT: the program text pointer |
| 4EE6h | 2 | INPP | INPUT: the answer pointer (0 = ask again) |
| 4EE8h | 2 | GCNEW |  |
| 4EF2h | 1 | PDEV | 1 = PRINT / LIST go to the printer |
| 4EF3h | 1 | PCOL | the printer's column (for "," and TAB) |
| 4F08h | 252 | VSTK | the value stack |
| 5004h | 1 | VSTKE |  |
| 5008h | 1 | MT1 | 5-byte temporaries |
| 500Dh | 5 | MT2 |  |
| 5012h | 5 | MT3 |  |
| 5017h | 5 | MT4 |  |
| 501Ch | 5 | MT5 |  |
| 5021h | 2 | MEXP |  |
| 5023h | 1 | MSGN |  |
| 5024h | 1 | MFLG |  |
| 5025h | 5 | RNDST | the RND state: the last number (packed) |
| 50B8h | 2 | TSUM | checksum |
| 50BAh | 17 | TNAME | the name asked for (0Dh at the end; first byte 0Dh = any) |
| 50CBh | 1 | TMODE | 0 LOAD, 1 VERIFY |
| 50CCh | 2 | TTXT | the text pointer during tape work |
| 50CEh | 2 | MTOPV | the top of the BASIC's memory (LIMIT), at most MEMTOP |
| 50D0h | 1 | TMRKN |  |
| 50D1h | 1 | TMSAVE |  |
| 50D2h | 1 | TWB |  |
| 50D3h | 2 | RDSP | the stack in 028Eh (0: not in it) |
| 50D8h | 1 | GRES | graphics resolution: 0 = 640 x 200 (GH), 1 = 320 x 200 (GN) |
| 50D9h | 1 | GSHOW | the pages shown (F6h) |
| 50DAh | 1 | GIN | the input page (1-3) |
| 50DBh | 2 | POSH | the position pointer |
| 50DDh | 2 | POSV |  |
| 50E0h | 2 | LX1 | LINE: the segment's points |
| 50E2h | 2 | LY1 |  |
| 50E4h | 2 | LX2 |  |
| 50E6h | 2 | LY2 |  |
| 50E8h | 2 | LDX | the major / minor lengths |
| 50EAh | 2 | LDY |  |
| 50ECh | 2 | LERR |  |
| 50EEh | 1 | LSTEP | the minor axis' step: 1 / FFh |
| 50EFh | 1 | LMODE | 1 set (LINE), 0 reset (BLINE); PATTERN / SET too |
| 50F0h | 1 | PN | PATTERN: the rows a column (signed) |
| 50F1h | 1 | PCNT |  |
| 50F2h | 2 | PY0 |  |
| 50F4h | 2 | PSTR |  |
| 50F6h | 1 | PLEN |  |
| 50F8h | 1 | GLAST | the key GET saw last |
| 50F9h | 1 | GETCH | its character as a string |
| 50FCh | 78 | DFNTAB | the parameter's letter (0 = not defined), where the expression is |
| 514Ah | 1 | FNDEP | calls inside each other now |
| 514Bh | 2 | FNTP | FNTXT's free place |
| 514Dh | 1 | MTEMPO | the tempo 1-7 |
| 514Eh | 1 | MLEN | the length (0-9) a note without one takes (it stays from the last note given one) |
| 514Fh | 1 | MOCT | the octave of the note being read: 0 low, 1 middle, 2 high |
| 5150h | 1 | MSHP | # seen |
| 5151h | 1 | MREST | the note is a rest |
| 5152h | 1 | MTONE |  |
| 5153h | 1 | MNOTE |  |
| 5154h | 2 | CSBASE | FOR / GOSUB frames from here (the top of the BASIC's memory, MTOPV) ... |
| 5156h | 2 | CSEND | ... up to here (the LIMIT: 184 bytes, as MZ-1Z001 keeps there) |
| 5158h | 2 | MCNT | characters left to play (MELDY: FFFFh) |
| 515Ah | 1 | DATAL | DATAP is a line address to look from (1) / a pointer into a DATA (0) |
| 515Bh | 1 | TIMEB | AM (0) / PM (1) when set |

#### 空き領域(使われていない番地)

機械語を置く場所、または本体を書き換えるときの余地。ソースに書いてある変数の残りから数え、さらに**試験を全部走らせたとき(`test/basic2k_*_test.js`)に BASIC が書いた番地を除いた**もの。試験が通らない使い方(まれな文や、エラーの経路)で書く番地は、まだ数えていないかもしれません(下の「確かめ方」を見てください)。

**モニタの作業域(1000h〜12FFh。本物の MZ-1Z001 ではモニタが使う所。本物用の機械語ソフトが自分で使うことがある)**: 11D3h〜11FFh(45)、1229h〜123Fh(23)

**BASIC の作業域(4D08h〜515Bh)**: 4D08h〜4D0Bh(4)

**本体の中の空き(「そのためにあけてある所」。0003h〜0FFFh。モニタの入口の番地を動かさないために、コードの間にある隙間)**: 0034h〜0037h(4)、0240h〜028Dh(78)、053Bh〜0561h(39)、05EAh〜05F2h(9)、05F6h〜05FCh(7)、067Eh〜06A1h(36)、082Eh〜0831h(4)、0884h〜0888h(5)、08A5h〜08B4h(16)、08C0h〜08C3h(4)、094Ah〜0951h(8)、09AAh〜0A2Dh(132)、0C20h〜0C28h(9)、0E49h〜0E4Fh(7)、0E53h〜0E5Dh(11)、0EA1h〜0EA8h(8)、0F0Bh〜0F13h(9)、0F17h〜0F21h(11)

**本体の終わりと行の入れ物の間**: 4CF8h〜4D0Ch(21 バイト)。

**BASIC で使える RAM**: プログラムと変数は 515Ch〜(LIMIT x で上を決める。SIZE = x − 515Ch − 2 − 184)。LIMIT の上(最大 FF00h〜)は機械語とデータの置き場。 「データファイルの入れ物 FF00h〜FFFFh」(LIMIT MAX より上)。

## 確かめ方

- 表の変数の番地は、アセンブラのラベル一覧(`z80as -l`)から取っている。大きさは、ソースの宣言の注釈の最初の数(`; 2: ...` の 2)。
- 空き領域は、宣言されている変数と場所の決まったものを引き、試験の実行中に BASIC が書いた番地(`probe/wtrace.js` で `probe/writes.json` に集めたもの)も引いた残り。試験で走らない経路(スタックの伸びすぎ、まれなエラー)は数えていない。確かなのは、本体の 0000h〜終わりと、LIMIT の上(機械語の置き場)。
- 本物の MZ-1Z001 / MZ-1Z002 / SB-5520 との場所の違いは、`basic2k/NOTES.md` に書いてある。
