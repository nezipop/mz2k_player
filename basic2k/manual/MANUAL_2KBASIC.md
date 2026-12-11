# 2K BASIC マニュアル(予約語・アドレス・空き領域)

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

### 2K BASIC

- 出力: `out/2KBASIC.mzt`
- 本体: 0000h〜4D0Ah(19723 バイト。0000h に置いて 0000h から始める)
- 打った行の入れ物(LINEBUF): 4D0Dh〜(最大 4E0Ch まで)
- 作業域(BWORK): 5000h〜545Bh
- Z80 のスタック: 4F00h〜4FFFh(下へ伸びる。初めの SP = 5000h)
- BASIC のプログラム(TXTTAB): 545Ch〜(起動画面の「43500 Bytes」= 545Ch から FE48h まで。LIMIT MAX = FF00h、そのうち 184 バイトは FOR・GOSUB 用)

#### 使っているアドレス

場所が決まっているもの(本物の MZ-1Z001 に合わせた場所を含む):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1140h | 128 | THDR | テープ / SD のヘッダ(LOAD と 028Eh が置く。本物と同じ場所) |
| 1240h | 160 | DKTAB | F1〜F10 の文字(DEF KEY) |
| 12E0h | 32 | FNTXT | 打った DEF FN の式 |
| 4D0Dh | 256 | LINEBUF | 打った行(画面から読んだ文字。最大 255 文字と 0Dh) |
| 5000h | 256 | CRBUF | 中間コードの 1 行(打った行を変えたもの) |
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
| 5100h | 2 | TXTEND | after the program's 00 00 |
| 5102h | 2 | LINENO | the line number typed |
| 5104h | 2 | LSTFROM | LIST from |
| 5106h | 2 | LSTTO | LIST to |
| 5108h | 1 | RAWQ | crunching DATA: in quotes |
| 510Ah | 2 | WHERE | STORE: where the line goes |
| 510Ch | 2 | OLDEND | STORE: the end before |
| 5120h | 8 | FAC | sign, exp lo, exp hi, guard, m0, m1, m2, m3 (8) |
| 5128h | 8 | ARG |  |
| 5130h | 8 | FTMP | product / remainder |
| 5138h | 8 | FTMP2 |  |
| 5140h | 1 | FCNT | loop count |
| 5141h | 4 | NUMACC | FIN: the digits as a 32-bit number while they fit |
| 5145h | 1 | FINBIG | FIN: they did not fit: FAC from there on |
| 5148h | 5 | FPK | a packed number for the helpers |
| 5150h | 5 | FPK2 |  |
| 5158h | 2 | DECEX | decimal exponent (input / output) |
| 515Ah | 2 | TIMES | the seconds (0-43199) when set |
| 515Ch | 2 | TIMC2 | counter 2 when set |
| 5160h | 16 | DIGBUF | digits for output |
| 5170h | 24 | NUMBUF | a number as text (FOUT) |
| 5188h | 1 | FINDOT |  |
| 5189h | 1 | FINDIG |  |
| 5190h | 1 | VALTYP | the last value: 0 number (FAC), 1 string (STRL, STRP) |
| 5191h | 1 | STRL | string length |
| 5192h | 2 | STRP | string address |
| 5194h | 2 | VSP | value stack pointer |
| 5196h | 2 | VAREND | end of the variables (they start at TXTEND) |
| 5198h | 2 | STRTOP | the string space's bottom (it grows down from MEMTOP) |
| 519Ah | 2 | NAME | a variable name being looked for |
| 519Ch | 1 | RELOP | comparison: bit 0 <, bit 1 =, bit 2 > |
| 519Eh | 2 | TXTP | the text pointer, kept while helpers use HL |
| 51A0h | 1 | STR2L |  |
| 51A1h | 2 | STR2P |  |
| 51B0h | 1 | RUNFLG | 0 = a typed line, 1 = running the program |
| 51B1h | 2 | CURLIN | the line running |
| 51B3h | 2 | CURPTR | its address |
| 51B5h | 2 | CSP | the control stack (FOR / GOSUB) pointer |
| 51B7h | 2 | CONTP | CONT: the text pointer (0 = cannot continue) |
| 51B9h | 2 | CONTL | CONT: the line's address |
| 51BBh | 2 | DATAP | READ: the next DATA item (0 = look for a DATA from the start) |
| 51BDh | 1 | NFOR | FORs open |
| 51BEh | 1 | NGOSUB | GOSUBs open |
| 51BFh | 2 | FORVAR | FOR / NEXT: the variable's value address |
| 51C2h | 2 | NXTTXT |  |
| 51C4h | 2 | FRM | the FOR frame's start |
| 51C6h | 2 | ARYEND | the arrays are from VAREND to here |
| 51C8h | 1 | DIMN | DIM: dimensions |
| 51C9h | 8 | DIMS | DIM / an element: the sizes or indices (up to 4 dimensions) |
| 51D2h | 2 | ASIZE |  |
| 51D4h | 2 | GCLIM | GC: strings below this are not moved yet |
| 51D6h | 2 | GCTOP | GC: the new top |
| 51D8h | 2 | GCBEST | GC: the highest string found |
| 51DAh | 1 | GCLEN |  |
| 51DBh | 1 | INPCOL | INPUT: the column the answer starts at |
| 51DCh | 2 | INPTXT | INPUT: the program text pointer |
| 51DEh | 2 | INPP | INPUT: the answer pointer (0 = ask again) |
| 51E0h | 2 | GCNEW |  |
| 51EAh | 1 | PDEV | 1 = PRINT / LIST go to the printer |
| 51EBh | 1 | PCOL | the printer's column (for "," and TAB) |
| 5200h | 252 | VSTK | the value stack |
| 52FCh | 1 | VSTKE |  |
| 5300h | 1 | MT1 | 5-byte temporaries |
| 5305h | 5 | MT2 |  |
| 530Ah | 5 | MT3 |  |
| 530Fh | 5 | MT4 |  |
| 5314h | 5 | MT5 |  |
| 5319h | 2 | MEXP |  |
| 531Bh | 1 | MSGN |  |
| 531Ch | 1 | MFLG |  |
| 531Dh | 5 | RNDST | the RND state: the last number (packed) |
| 53B0h | 2 | TSUM | checksum |
| 53B2h | 17 | TNAME | the name asked for (0Dh at the end; first byte 0Dh = any) |
| 53C3h | 1 | TMODE | 0 LOAD, 1 VERIFY |
| 53C4h | 2 | TTXT | the text pointer during tape work |
| 53C6h | 2 | MTOPV | the top of the BASIC's memory (LIMIT), at most MEMTOP |
| 53C8h | 1 | TMRKN |  |
| 53C9h | 1 | TMSAVE |  |
| 53CAh | 1 | TWB |  |
| 53CBh | 2 | RDSP | the stack in 028Eh (0: not in it) |
| 53D0h | 1 | GRES | graphics resolution: 0 = 640 x 200 (GH), 1 = 320 x 200 (GN) |
| 53D1h | 1 | GSHOW | the pages shown (F6h) |
| 53D2h | 1 | GIN | the input page (1-3) |
| 53D3h | 2 | POSH | the position pointer |
| 53D5h | 2 | POSV |  |
| 53D8h | 2 | LX1 | LINE: the segment's points |
| 53DAh | 2 | LY1 |  |
| 53DCh | 2 | LX2 |  |
| 53DEh | 2 | LY2 |  |
| 53E0h | 2 | LDX | the major / minor lengths |
| 53E2h | 2 | LDY |  |
| 53E4h | 2 | LERR |  |
| 53E6h | 1 | LSTEP | the minor axis' step: 1 / FFh |
| 53E7h | 1 | LMODE | 1 set (LINE), 0 reset (BLINE); PATTERN / SET too |
| 53E8h | 1 | PN | PATTERN: the rows a column (signed) |
| 53E9h | 1 | PCNT |  |
| 53EAh | 2 | PY0 |  |
| 53ECh | 2 | PSTR |  |
| 53EEh | 1 | PLEN |  |
| 53F0h | 1 | GLAST | the key GET saw last |
| 53F1h | 1 | GETCH | its character as a string |
| 53F4h | 78 | DFNTAB | the parameter's letter (0 = not defined), where the expression is |
| 5442h | 1 | FNDEP | calls inside each other now |
| 5443h | 2 | FNTP | FNTXT's free place |
| 5445h | 1 | MTEMPO | the tempo 1-7 |
| 5446h | 1 | MLEN | the length (0-9) a note without one takes (it stays from the last note given one) |
| 5447h | 1 | MOCT | the octave of the note being read: 0 low, 1 middle, 2 high |
| 5448h | 1 | MSHP | # seen |
| 5449h | 1 | MREST | the note is a rest |
| 544Ah | 1 | MTONE |  |
| 544Bh | 1 | MNOTE |  |
| 544Ch | 2 | CSBASE | FOR / GOSUB frames from here (the top of the BASIC's memory, MTOPV) ... |
| 544Eh | 2 | CSEND | ... up to here (the LIMIT: 184 bytes, as MZ-1Z001 keeps there) |
| 5450h | 2 | MCNT | characters left to play (MELDY: FFFFh) |
| 5452h | 1 | DATAL | DATAP is a line address to look from (1) / a pointer into a DATA (0) |
| 5453h | 1 | TIMEB | AM (0) / PM (1) when set |

#### 空き領域(使われていない番地)

機械語を置く場所、または本体を書き換えるときの余地。ソースに書いてある変数の残りから数え、さらに**試験を全部走らせたとき(`test/basic2k_*_test.js`)に BASIC が書いた番地を除いた**もの。試験が通らない使い方(まれな文や、エラーの経路)で書く番地は、まだ数えていないかもしれません(下の「確かめ方」を見てください)。

**モニタの作業域(1000h〜12FFh。本物の MZ-1Z001 ではモニタが使う所。本物用の機械語ソフトが自分で使うことがある)**: 1000h〜1092h(147)、10BBh〜10FFh(69)、1106h〜111Bh(22)、11C0h〜11D0h(17)、11D3h〜11FFh(45)、1229h〜123Fh(23)

**BASIC の作業域(5000h〜545Bh)**: なし

**本体の中の空き(「そのためにあけてある所」。0003h〜0FFFh。モニタの入口の番地を動かさないために、コードの間にある隙間)**: 0034h〜0037h(4)、0286h〜028Dh(8)、054Ch〜0561h(22)、05EAh〜05F2h(9)、05F6h〜05FCh(7)、067Eh〜06A1h(36)、082Eh〜0831h(4)、08A5h〜08B4h(16)、08C0h〜08C3h(4)、0948h〜0951h(10)、0A20h〜0A2Dh(14)、0C20h〜0C28h(9)、0E49h〜0E4Fh(7)、0E53h〜0E5Dh(11)、0EA1h〜0EA8h(8)、0F0Bh〜0F13h(9)、0F17h〜0F21h(11)

**本体の終わりと行の入れ物の間**: 4D0Bh〜4D0Ch(2 バイト)。

**BASIC で使える RAM**: プログラムと変数は 545Ch〜(LIMIT x で上を決める。SIZE = x − 545Ch − 2 − 184)。LIMIT の上(最大 FF00h〜)は機械語とデータの置き場。

### 2K BASIC SD(SD 版)

- 出力: `out/2KBASICSD.mzt`
- 本体: 0000h〜4DDCh(19933 バイト。0000h に置いて 0000h から始める)
- 打った行の入れ物(LINEBUF): 4E0Dh〜(最大 4F0Ch まで)
- 作業域(BWORK): 5100h〜555Bh
- Z80 のスタック: 5000h〜50FFh(下へ伸びる。初めの SP = 5100h)
- BASIC のプログラム(TXTTAB): 555Ch〜(起動画面の「43244 Bytes」= 555Ch から FE48h まで。LIMIT MAX = FF00h、そのうち 184 バイトは FOR・GOSUB 用)

#### 使っているアドレス

場所が決まっているもの(本物の MZ-1Z001 に合わせた場所を含む):

| 番地 | 大きさ | 名前 | 内容 |
|---|---|---|---|
| 1140h | 128 | THDR | テープ / SD のヘッダ(LOAD と 028Eh が置く。本物と同じ場所) |
| 1240h | 160 | DKTAB | F1〜F10 の文字(DEF KEY) |
| 12E0h | 32 | FNTXT | 打った DEF FN の式 |
| 4E0Dh | 256 | LINEBUF | 打った行(画面から読んだ文字。最大 255 文字と 0Dh) |
| 5100h | 256 | CRBUF | 中間コードの 1 行(打った行を変えたもの) |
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
| 5200h | 2 | TXTEND | after the program's 00 00 |
| 5202h | 2 | LINENO | the line number typed |
| 5204h | 2 | LSTFROM | LIST from |
| 5206h | 2 | LSTTO | LIST to |
| 5208h | 1 | RAWQ | crunching DATA: in quotes |
| 520Ah | 2 | WHERE | STORE: where the line goes |
| 520Ch | 2 | OLDEND | STORE: the end before |
| 5220h | 8 | FAC | sign, exp lo, exp hi, guard, m0, m1, m2, m3 (8) |
| 5228h | 8 | ARG |  |
| 5230h | 8 | FTMP | product / remainder |
| 5238h | 8 | FTMP2 |  |
| 5240h | 1 | FCNT | loop count |
| 5241h | 4 | NUMACC | FIN: the digits as a 32-bit number while they fit |
| 5245h | 1 | FINBIG | FIN: they did not fit: FAC from there on |
| 5248h | 5 | FPK | a packed number for the helpers |
| 5250h | 5 | FPK2 |  |
| 5258h | 2 | DECEX | decimal exponent (input / output) |
| 525Ah | 2 | TIMES | the seconds (0-43199) when set |
| 525Ch | 2 | TIMC2 | counter 2 when set |
| 5260h | 16 | DIGBUF | digits for output |
| 5270h | 24 | NUMBUF | a number as text (FOUT) |
| 5288h | 1 | FINDOT |  |
| 5289h | 1 | FINDIG |  |
| 5290h | 1 | VALTYP | the last value: 0 number (FAC), 1 string (STRL, STRP) |
| 5291h | 1 | STRL | string length |
| 5292h | 2 | STRP | string address |
| 5294h | 2 | VSP | value stack pointer |
| 5296h | 2 | VAREND | end of the variables (they start at TXTEND) |
| 5298h | 2 | STRTOP | the string space's bottom (it grows down from MEMTOP) |
| 529Ah | 2 | NAME | a variable name being looked for |
| 529Ch | 1 | RELOP | comparison: bit 0 <, bit 1 =, bit 2 > |
| 529Eh | 2 | TXTP | the text pointer, kept while helpers use HL |
| 52A0h | 1 | STR2L |  |
| 52A1h | 2 | STR2P |  |
| 52B0h | 1 | RUNFLG | 0 = a typed line, 1 = running the program |
| 52B1h | 2 | CURLIN | the line running |
| 52B3h | 2 | CURPTR | its address |
| 52B5h | 2 | CSP | the control stack (FOR / GOSUB) pointer |
| 52B7h | 2 | CONTP | CONT: the text pointer (0 = cannot continue) |
| 52B9h | 2 | CONTL | CONT: the line's address |
| 52BBh | 2 | DATAP | READ: the next DATA item (0 = look for a DATA from the start) |
| 52BDh | 1 | NFOR | FORs open |
| 52BEh | 1 | NGOSUB | GOSUBs open |
| 52BFh | 2 | FORVAR | FOR / NEXT: the variable's value address |
| 52C2h | 2 | NXTTXT |  |
| 52C4h | 2 | FRM | the FOR frame's start |
| 52C6h | 2 | ARYEND | the arrays are from VAREND to here |
| 52C8h | 1 | DIMN | DIM: dimensions |
| 52C9h | 8 | DIMS | DIM / an element: the sizes or indices (up to 4 dimensions) |
| 52D2h | 2 | ASIZE |  |
| 52D4h | 2 | GCLIM | GC: strings below this are not moved yet |
| 52D6h | 2 | GCTOP | GC: the new top |
| 52D8h | 2 | GCBEST | GC: the highest string found |
| 52DAh | 1 | GCLEN |  |
| 52DBh | 1 | INPCOL | INPUT: the column the answer starts at |
| 52DCh | 2 | INPTXT | INPUT: the program text pointer |
| 52DEh | 2 | INPP | INPUT: the answer pointer (0 = ask again) |
| 52E0h | 2 | GCNEW |  |
| 52EAh | 1 | PDEV | 1 = PRINT / LIST go to the printer |
| 52EBh | 1 | PCOL | the printer's column (for "," and TAB) |
| 5300h | 252 | VSTK | the value stack |
| 53FCh | 1 | VSTKE |  |
| 5400h | 1 | MT1 | 5-byte temporaries |
| 5405h | 5 | MT2 |  |
| 540Ah | 5 | MT3 |  |
| 540Fh | 5 | MT4 |  |
| 5414h | 5 | MT5 |  |
| 5419h | 2 | MEXP |  |
| 541Bh | 1 | MSGN |  |
| 541Ch | 1 | MFLG |  |
| 541Dh | 5 | RNDST | the RND state: the last number (packed) |
| 54B0h | 2 | TSUM | checksum |
| 54B2h | 17 | TNAME | the name asked for (0Dh at the end; first byte 0Dh = any) |
| 54C3h | 1 | TMODE | 0 LOAD, 1 VERIFY |
| 54C4h | 2 | TTXT | the text pointer during tape work |
| 54C6h | 2 | MTOPV | the top of the BASIC's memory (LIMIT), at most MEMTOP |
| 54C8h | 1 | TMRKN |  |
| 54C9h | 1 | TMSAVE |  |
| 54CAh | 1 | TWB |  |
| 54CBh | 2 | RDSP | the stack in 028Eh (0: not in it) |
| 54D0h | 1 | GRES | graphics resolution: 0 = 640 x 200 (GH), 1 = 320 x 200 (GN) |
| 54D1h | 1 | GSHOW | the pages shown (F6h) |
| 54D2h | 1 | GIN | the input page (1-3) |
| 54D3h | 2 | POSH | the position pointer |
| 54D5h | 2 | POSV |  |
| 54D8h | 2 | LX1 | LINE: the segment's points |
| 54DAh | 2 | LY1 |  |
| 54DCh | 2 | LX2 |  |
| 54DEh | 2 | LY2 |  |
| 54E0h | 2 | LDX | the major / minor lengths |
| 54E2h | 2 | LDY |  |
| 54E4h | 2 | LERR |  |
| 54E6h | 1 | LSTEP | the minor axis' step: 1 / FFh |
| 54E7h | 1 | LMODE | 1 set (LINE), 0 reset (BLINE); PATTERN / SET too |
| 54E8h | 1 | PN | PATTERN: the rows a column (signed) |
| 54E9h | 1 | PCNT |  |
| 54EAh | 2 | PY0 |  |
| 54ECh | 2 | PSTR |  |
| 54EEh | 1 | PLEN |  |
| 54F0h | 1 | GLAST | the key GET saw last |
| 54F1h | 1 | GETCH | its character as a string |
| 54F4h | 78 | DFNTAB | the parameter's letter (0 = not defined), where the expression is |
| 5542h | 1 | FNDEP | calls inside each other now |
| 5543h | 2 | FNTP | FNTXT's free place |
| 5545h | 1 | MTEMPO | the tempo 1-7 |
| 5546h | 1 | MLEN | the length (0-9) a note without one takes (it stays from the last note given one) |
| 5547h | 1 | MOCT | the octave of the note being read: 0 low, 1 middle, 2 high |
| 5548h | 1 | MSHP | # seen |
| 5549h | 1 | MREST | the note is a rest |
| 554Ah | 1 | MTONE |  |
| 554Bh | 1 | MNOTE |  |
| 554Ch | 2 | CSBASE | FOR / GOSUB frames from here (the top of the BASIC's memory, MTOPV) ... |
| 554Eh | 2 | CSEND | ... up to here (the LIMIT: 184 bytes, as MZ-1Z001 keeps there) |
| 5550h | 2 | MCNT | characters left to play (MELDY: FFFFh) |
| 5552h | 1 | DATAL | DATAP is a line address to look from (1) / a pointer into a DATA (0) |
| 5553h | 1 | TIMEB | AM (0) / PM (1) when set |

#### 空き領域(使われていない番地)

機械語を置く場所、または本体を書き換えるときの余地。ソースに書いてある変数の残りから数え、さらに**試験を全部走らせたとき(`test/basic2k_*_test.js`)に BASIC が書いた番地を除いた**もの。試験が通らない使い方(まれな文や、エラーの経路)で書く番地は、まだ数えていないかもしれません(下の「確かめ方」を見てください)。

**モニタの作業域(1000h〜12FFh。本物の MZ-1Z001 ではモニタが使う所。本物用の機械語ソフトが自分で使うことがある)**: 1000h〜1092h(147)、10BBh〜10FFh(69)、1106h〜113Fh(58)、11C0h〜11D0h(17)、11D3h〜11FFh(45)、1229h〜123Fh(23)

**BASIC の作業域(5100h〜555Bh)**: なし

**本体の中の空き(「そのためにあけてある所」。0003h〜0FFFh。モニタの入口の番地を動かさないために、コードの間にある隙間)**: 0034h〜0037h(4)、0286h〜028Dh(8)、029Fh〜02B1h(19)、054Ch〜0561h(22)、05EAh〜05F2h(9)、05F6h〜05FCh(7)、0600h〜0613h(20)、0617h〜0622h(12)、067Eh〜06A1h(36)、082Eh〜0831h(4)、08A5h〜08B4h(16)、08C0h〜08C3h(4)、0948h〜0951h(10)、0A20h〜0A2Dh(14)、0C20h〜0C28h(9)、0E49h〜0E4Fh(7)、0E53h〜0E5Dh(11)、0EA1h〜0EA8h(8)、0F0Bh〜0F13h(9)、0F17h〜0F21h(11)、0F25h〜0F3Eh(26)

**本体の終わりと行の入れ物の間**: 4DDDh〜4E0Ch(48 バイト)。

**BASIC で使える RAM**: プログラムと変数は 555Ch〜(LIMIT x で上を決める。SIZE = x − 555Ch − 2 − 184)。LIMIT の上(最大 FF00h〜)は機械語とデータの置き場。

## 確かめ方

- 表の変数の番地は、アセンブラのラベル一覧(`z80as -l`)から取っている。大きさは、ソースの宣言の注釈の最初の数(`; 2: ...` の 2)。
- 空き領域は、宣言されている変数と場所の決まったものを引き、試験の実行中に BASIC が書いた番地(`probe/wtrace.js` で `probe/writes.json` に集めたもの)も引いた残り。試験で走らない経路(スタックの伸びすぎ、まれなエラー)は数えていない。確かなのは、本体の 0000h〜終わりと、LIMIT の上(機械語の置き場)。
- 本物の MZ-1Z001 / MZ-1Z002 / SB-5520 との場所の違いは、`basic2k/NOTES.md` に書いてある。
