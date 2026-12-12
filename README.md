# mz2k_player

MZ-2K Player(MZ-80K / MZ-700 / MZ-80B / MZ-2000 / MZ-2200 ブラウザプレイヤー)。**作業用リポジトリ。** 公開するのは `web/` だけで、`tools/export_public.sh 公開用リポジトリの場所` で書き出す(プレイヤー: MIT、字: SIL OFL 1.1、`web/demo/` は作者の自作ゲーム)。

- `web/` … プレイヤーのページ一式(ここが公開物になる。`web/README.md`)
- `test/` … 確かめの道具(node で動かす。`test/check_all.sh` でまとめて約 1 分)
- `test/hw/` … 実機で測る試験プログラム(CLOCKTST2・CPUTEST)
- `tools/zasm.js` … プレイヤー用の小さな Z80 アセンブラ(依存なし。z80as と同じバイトになることを `test/zasm_test.js` で確かめる。自作モニターを CI で組み直すため)
- `monitor/` … プレイヤーの自作モニター MZP-80K(SP-1002 互換)と、同じソースから組む MZ-700 用の MZP-700(クリーンルーム。`monitor/NOTES.md`。ROM が無いときはこれで起動)
- `py_model/` … リーベル戦記 Web 版のときの Python の模型(参考)

ライセンス: `LICENSE`(MIT。`web/`・`basic2k/`・`monitor/` と自作ゲームのディスクは、それぞれの決まりによる)。

入れないもの(`.gitignore`): シャープの ROM・BASIC(`rom/`)、受け取ったソフト(`testsw/`)、ZEXDOC / ZEXALL(GPL)。
試験に使うときは、それぞれ `rom/IPL.ROM`・`rom/FONT.ROM`・`rom/BASIC.mzt`、`testsw/`、`test/zexdoc.com`・`test/zexall.com` に置く。

テスト: CI(`test/ci.sh`)はこれらのファイル無しで回り、要るテストは飛ぶ。飛ぶテストは `tools/ci_plan.js` の `ROM_TESTS` に一覧がある。
マージの前に、変更がそれらに関わるとき(コア・Z80・FDC・テープ・速度・2K BASIC・80K / 700 のモニター・IPL)は、ファイルを置いた所で
`sh tools/rom_tests.sh [rom.zip]` を回し、最後の行を PR の「実ROMテスト」の欄に貼る(変更したファイルから回すテストを選ぶ。`--all` で全部)。
zip は一番上が `rom/`・`rom80b/`・`rom2200/`・`rom80k/`・`rom700/`・`testsw/` のもの。Playwright と Chrome の場所は `PW`・`CHROME` で変えられる。

このプレイヤーは AI〈Claude〉を使って制作しています。
