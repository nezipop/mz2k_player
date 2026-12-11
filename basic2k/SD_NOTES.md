# 2K BASIC SD / 2K COLOR BASIC SD(2026-12-04)

MZ-2000_SD(yanataka60 の SD カード基板。8255 が A0h〜A3h、Arduino が SD カードを扱う)につなぐ版。**テープの代わりに SD** を使う(1Z001SD と同じ考え方。テープは使えない)。元のテープ版(`2KBASIC.mzt`・`2KBASICC.mzt`)は変えていない(`.bin` が 1 バイトも変わらないことを確かめた)。

出力: `out/2KBASICSD.mzt`(MZ-1Z001 の形。名前 `2K BASIC SD`)、`out/2KBASICCSD.mzt`(MZ-1Z002 の形、COLOR あり。名前 `2K COLOR BAS SD`)。どちらも 0000h に読んで 0000h から始める(いつもの 2K BASIC と同じ)。`tools/build.sh` の `one … 1 <SHIFT>` が作る(`SD` = 1)。

## 使い方(1Z001SD と同じ)
- **SAVE "名前"**: `WRITING 名前` と出て、SD に `名前.MZT` ができる(名前は 16 文字まで。**名前なしの SAVE は `.MZT` というファイルができるので使わない**)。
- **LOAD**: `DOS FILE:` と出るので **SD 上のファイル名**(`.MZT` は付けても付けなくてもよい)を打つ。`FOUND "名前"` → `LOADING "名前"`。LOAD "名前" と書いたときは、SD のファイルの中のヘッダの名前が一致しないと `DOS FILE:` をまた聞く。
- **一覧**: `DOS FILE:` のところで `*FDL`(`*FDL x` で x で始まる名前だけ)。20 件ずつ止まり、何かキー = 次、B = 戻る、BREAK / SHIFT+BREAK / カーソル↑ = やめる。一覧の行は `DOS FILE:名前.MZT` なので、行へカーソルを動かして RETURN を押すとその名前で読める。
- **MON**: `L` は `DOS FILE:` だけ(`FILE NAME:` は聞かない)、`S` は今までどおり `FILE NAME:`、`V` は `DOS FILE:` を聞いて照合はせず `OK`。**028Eh / 02B2h**(機械語から呼ぶ入口)も SD(028Eh が `DOS FILE:` を聞いてヘッダを 1140h へ、02B2h が本体)。
- **エラー**: 装置の状態 F0h = `SD-CARD INITIALIZE ERROR`、F1h = `NOT FIND FILE`、F3h = `FILE EXIST`、F4h = `COMMAND FAILED!`、ほかは `番号 ERROR`。そのあと `*Break`(プログラムの中なら `Break in 行`)で戻る。
- **装置が無い・止まったとき**: 待ちの中で BREAK を押すと抜けられる(ハングしない)。
- REW / FAST は何も起きない(デッキが無い)。

## メモリ
- **2K BASIC SD は 4D00h から上を 100h 上へずらした**(SHIFT = 100h。プログラムは 555Ch から。`43244 Bytes`)。SD の部分は 2K BASIC の空き(18 バイト)に入らなかったため。1Z001SD は 1604 バイト使っているので、それより小さい。
- 2K COLOR BASIC SD は COLOR 版(SHIFT = 1100h。`39148 Bytes`)のまま(空きに入った)。

## 作り(`src/sd.asm`。tape.asm が SD = 1 のとき取り込む)
- テープの信号の部分(書く・読む・待ち。TRBLK 以下)を、同じ入口で SD に置き換えた: `TRBLK`(A = 36 でヘッダ 128 バイト、A = 18 で本体)、`TWHDR`、`TWBODY`、`TPLAY`(何もしない)。LOAD / SAVE / MON の本体(tape.asm・mon2.asm)はそのまま使う。
- 8255: A3h ← 8Ah で初期化(PA 出力・PB 入力・PC 上位入力 / 下位出力)。1 バイトを上 4 ビット→下 4 ビットの 2 回 A0h へ出し、A3h ← 05h(PC bit 2 = 1)→ PC bit 7 が 1 になるのを待つ → A3h ← 04h → bit 7 が 0 になるのを待つ。受けるのは bit 7 = 1 を待って A1h を読み、05h → bit 7 = 0 を待つ → 04h。
- 命令: 91h ヘッダ書き(128 バイト → 状態)、92h 本体書き(大きさ 2 バイト → 状態 → 本体)、93h ヘッダ読み(名前 32 バイト + CR → 状態 2 回 → 128 バイト → 状態)、94h 本体読み(状態 2 回 → 大きさ 2 バイトを送る → 本体 → 状態)、83h 一覧(絞り込み 33 バイト(CR は 00h)→ 1 行ずつ 00h 止まり、FEh = 区切り(返事 00h 続ける / 'B' 戻る / FFh やめる)、FFh = 終わり → 状態)。各命令の最初の 1 バイトのあとに状態が 1 つ返る。
- `DOS FILE:` の入力は、モニタの行の場所(BUFER = 1093h)を使う(BASIC の打った行は壊さない。`LOAD:RUN` の続きが残る)。

## 確かめたこと(`test/basic2k_sd_test.js`、`test/sd_device.js` = 仕様どおりに返事をする仮の装置)
SAVE(テープ版の SAVE と同じ MZT。読み込み番地だけ違う)、LOAD(FOUND / LOADING、LIST が同じ、`LOAD:PRINT` の続き)、LOAD "名前" で違う名前を飛ばす、NOT FIND FILE、`*FDL`(25 件 = 2 ページ、絞り込み)、MON の L / S / V、028Eh / 02B2h、エラー(F0・F3・F4・F1・不明)、装置なしの BREAK を、2 つの版で確かめた。

## まだ分からない・確かめていない
- (確認済み 2026-12-04) **実機**(MZ-2000 + SD 基板)で、起動・キー入力・LOAD(`MON` の `L` と BASIC の `LOAD`)・SAVE・`*FDL` が動いた。実機のキー入力では BREAK の読み方の問題が見つかり、直した(`NOTES.md` の「実機で分かったキーの問題」)。
- 装置側の細かい動き(`FILE EXIST` が出る条件、名前の後ろのゴミの扱い。名前は 32 バイト + CR を、名前の後ろを CR で埋めて送っている)。Arduino のプログラム(MZ-80K_SD の `.ino`)を見ないと確かめられない。
- プレイヤーには SD の装置が無い(A0h〜A3h)ので、この 2 つはプレイヤーでは LOAD / SAVE が止まる(BREAK で戻る)。
