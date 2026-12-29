# Changelog

## [Unreleased]

### Added

- Tailwind CSS 4 用のテーマ `melta-ds-mcp/theme.css` を追加した。エントリ CSS で `tailwindcss` の後に読み込むと、Tailwind CSS 3 の CDN テンプレートで描いた見本と同じ文字サイズ・書体・色・影になる。中身は `design/contracts/tokens.json` と Tailwind CSS 3 の標準色の値から生成し、`foundations/theme.md` にも同じものを載せる。これまで `foundations/theme.md` に手書きしていた `@theme` はブランドカラーと本文色だけで、文字サイズ・書体・影が Tailwind の既定に戻っていた。セマンティック変数とダークモードの記述は「使う場合だけ」の節に分けた。
- Web の部品 CSS で値の直書きや未定義の変数を検出する `melta-lint --css` と `melta-ds-mcp/lint-css` を追加した。
- SPA の画面遷移後に、入力方法に応じて移動先の目印を出し分ける `melta-ds-mcp/route-focus` と専用 CSS を追加した。
- CSS の検査に使う `postcss`・`postcss-value-parser`・`color-name` を `melta-ds-mcp` の実行時の依存に追加した。
- `patterns/layout.md` に、外枠の中央に読む列を置く記事ページの見本を追加した。
- `components/radio.md` に、一覧の行の高さをその場で切り替える見本を追加した。

### Changed

- MCP と `llms.txt` は、既存製品の部品・見本・テーマを優先し、新規設計や判断に迷うときに設計文書を参照するよう案内する。生成後の `check_html` と人による確認は維持した。日英の導入手順で、公開パッケージからの値の取得と、main のテーマでボタンを表示する方法を分けた。

- Web の Textfield と Select は、灰色のページでも白い背景と濃い文字で表示されるようにした。契約と見本に背景と文字の色を明記し、Textfield には入力例の色も加えた。無効時の背景を見本の `bg-slate-50` に、入力の確認が済んだときの枠を成功色の `border-emerald-600` にそろえた。
- 文書と契約で食い違っていた値を、契約とトークンに合わせた。ナビのActive、Avatarのinitials、Buttonのlightedは、`bg-primary-50` に載せる文字を契約どおり `text-primary-600` に揃えた。`DESIGN.md` のQuick Reference、`components/avatar.md`、`patterns/interaction-states.md` が `text-primary-500` のままで、コントラスト比が4.12:1だった。`text-base` は18px、`text-sm` は15px、`shadow-xl` のライトの不透明度は0.1。サイドバーとメインの間は空けない。パスワード欄の見本のアイコンは `w-5 h-5`。
- RadioとSelectの使い分けを、選択肢が2〜5つならRadioを検討し、6つ以上ならSelectを使う形に揃えた。5つのとき、両方の説明に当てはまっていた。横並びの検索フォームのように場所が限られるときは、5つ以下でもSelectを使える。
- 契約の `tokenRefs` の文字色を、同じ契約のclassとレシピに合わせた。対象はButtonのlightedとAvatarのinitials。禁止ルール `TYPO_NO_XS_BODY` の代替の説明も18pxに直した。この3つに合わせて `melta-contracts` を0.11.1に上げた。classと生成するレシピは変わらない。
- ページ幅の決まりを「1サイト内では全ページ同一幅」から、外枠を1サイト内で揃え、中身を画面の目的に合わせて割る形に改めた。基準値は外枠70rem、読む列・入力欄40rem、操作する列24rem、2列の間隔6rem。`DESIGN.md` の `max-w-[1042px]` をこの4つに置き換えた。サイドバー付きのアプリ画面の幅は変えていない。ショーケースの「コンテンツ幅」の表は、用途の書き方を `patterns/layout.md` に揃えた。
- Radioで、選んだ時点で反映してよい場合を定めた。一覧の行の高さのように、結果がその場で見えてすぐ戻せるものに限る。ON/OFFの切り替えは、これまでどおりToggleで作る。選んだだけで、ページの移動、フォームの送信、グループの外へのフォーカス移動はしない。`DESIGN.md` のQuick Referenceに、その場で反映する選択と、送信して確定する選択の使い分けを足した。
- サイドバーの出し方を、`lg:` 以上は固定表示、`lg:` 未満はDrawerの2段に揃えた。`components/sidebar.md` と `patterns/responsive.md` に「タブレットはコンパクト表示」と書いた箇所が残り、見本・デモと食い違っていた。コンパクト表示は、利用者が切り替える設定などで引き続き使える。`DESIGN.md` のQuick Referenceに、サイドバーの出し方の1行を足した。
- 契約の見本 `htmlSample` を、`components/*.md` の見本の写しにした。MCPの `get_component` が返す見本も同じものになる。これまでは契約に別に手書きしていて、文書の見本を直しても、契約のほうは古いまま残っていた。押しても動かない見本や、Meltaが配っていないCSSを使う見本があった。写した見本は、動かすためのJavaScriptまで含む。見本は文書に書き、`npm run design:build` で契約に写す。ずれていると `npm run design:drift` が止める。
- 契約のclassのうち、文書や、同じ契約の `tokenRefs` と食い違っていたものを直した。TextfieldとSelectの `error` は、枠を `border-red-600` にし、背景の `bg-red-50` を外した。Modalの3種類は、画面より高い箱の上が切れて届かなかったので、`items-center` をやめて `overflow-y-auto *:my-auto` にした。箱は、この枠の直下に1つ置く。Overlayは `fixed` にした。Tooltipには `w-max` と、重なり順の `z-20` を足した。`w-max` が無いと、幅がボタンに縛られて縦長に折り返す。Radioの縦並びの間隔は `gap-4` にした。
- 契約の説明を、見本の実際の作りに合わせた。Date Pickerの `a11y.required` は `aria-label` ではなく `label association`、Skeletonは `sr-only` のテキスト。Checkboxの大きさは16px。

### Fixed

- Web の Button の契約で、`brand-outline` を押している間の背景と文字を見本にそろえた。`subtle` は通常の文字に本文色を使い、マウスを乗せたときの色は保った。Radio の任意の CSS では、フォーカスの輪の青を標準の主色に合わせた。
- 主色と白のコントラストが丸める前は4.5:1を下回ることを明記した。文字の大きさごとの基準、状態を示すドット、他の月の日付、成功・警告の背景に白文字を載せるときの説明も直した。
- `npm run design:drift-heal` が、手順書とCIの食い違いを見逃して再生成に進むことがあった。検査の見出しとエラーを別々に受け取っても、手順書に関わるエラーを見分けて再生成の前に止まるようにした。
- `patterns/` と `foundations/` の見本のボタン13個に `type="button"` を付けた。フォーム内に写したときの誤送信を防ぐ。部品、パターン、基礎のHTMLの見本で、ボタンの `type` の付け忘れを検査する。

- `components/sidebar.md` のレスポンシブ切替の見本（§6-3・§6-4）が、狭い画面で動かなかった。メニューを開くボタンに処理がつながっておらず、閉じたDrawerの中の見えないリンクにTabキーで入れた。ボタンから開閉できるように直し、閉じたDrawerと、開いている間の背面に `inert` を付けた。開いたまま `lg:` 以上に広げたときは、開いた状態を片づける。`examples/sidebar-demo.html` のDemo 4・6も同じ形に直した。デモでは、Drawerの中の項目を選んだときと、ブラウザで戻ったときにDrawerを閉じ、開いている間はほかのデモも操作できなくした。これまでは、項目やほかのデモのリンクを押すとページの先頭へ移動し、スクロールできないまま残った。

- `components/accordion.md`・`components/alert.md`・`components/copy-button.md` の見本が、ボタンを押しても動かなかった。HTMLが `toggleAccordion`・`closeAlert`・`copyCode` を呼ぶのに、その関数が文書のどこにも載っていなかった。それぞれの文書にJavaScriptを足した。Accordionは、閉じたPanelに `inert` を付け、開き終わったら高さの上限を外す。デフォルト展開の `max-height: 200px` も外した。中身が200pxより高いと、下が切れていた。Alertは、フェードしてからDOMから外す。Copy Buttonは、コピーに成功したときだけ完了の表示にし、`aria-label` を「コピーしました」に変えて2秒後に戻す。これまでのJavaScriptは、失敗しても完了の表示になり、`aria-label` を変えなかった。コードブロックでの使用例は、Tailwind CSS 4でボタンが右上に来なかったのを直した。
- `components/dropdown.md` のJavaScriptが、メニューを開閉するたびに、ページにあるすべての `aria-expanded` を `false` に書き換え、すべての `role="menu"` を閉じていた。同じページのAccordionなどが、開いているのに閉じた扱いになった。扱う対象を、このJavaScriptが開いたメニューと、そのメニューを開いたボタンだけにした。別の実装のメニューには触らない。
- `components/alert.md` の閉じるボタンつきの見本で、閉じるアイコンが、先頭のアイコンより4px上にずれていた。閉じるボタンに `mt-1` を足して、先頭のアイコンと同じ高さ（メッセージの1行目の中央）にそろえた。
- `components/toast.md` の見本は、置いても動かなかった。HTMLだけが載っていて、出す処理も、閉じる処理も、自動で消す処理も無かった。トーストを出す `showToast` と、閉じる `closeToast` を足した。SuccessとInfoは5秒で消え、ホバー中とフォーカス中はタイマーを止めて、離れたら残りの時間から再開する。ErrorとWarningは、閉じるまで残る。フォーカスがトーストの中にあるときは、Escapeでも閉じる。同時に出すのは5つまでで、超える分は古いものから消す。見本は `<template>` に入れ、ページに最初から置いたコンテナの中へ出す形にした。コンテナには `role="region"` と `aria-live="polite"` を付けた。コンテナは、`sm:` 未満の画面で左が16pxはみ出していた。左右に16pxを空けて、画面の幅に合わせた。折り返せない長い文字列は、閉じるボタンを右へ押し出していた。トーストの中で折り返すようにした。
- `components/modal.md` の見本は、置いても開閉できなかった。開いた状態のHTMLだけが載っていて、JavaScriptが無かった。開くボタン、閉じた状態、`openModal` と `closeModal` を足した。開くと最初のボタンにフォーカスが移り、TabとShift+Tabはモーダルの中で循環する。×、ボタン、外側のクリック、Escapeで閉じ、開いたボタンにフォーカスが戻る。開いている間は、モーダルの外の要素を `inert` にし、`body` のスクロールを止める。通知のコンテナだけは `inert` にしない。開いている間に出たトーストも、読み上げの対象に残り、閉じられる。Dialogは画面全体を覆っていて、外側を押してもOverlayに届かなかった。Dialogを `pointer-events-none` にし、中の箱で `pointer-events-auto` に戻した。中身が画面より高いと、上下が切れて届かなかった。Dialogの中をスクロールする形にした。かな漢字変換を取り消すEscapeでは閉じない。モーダルは1つずつ開く。開いている間に別のモーダルを開くと、先のモーダルを閉じる。
- `components/dropdown.md` のJavaScriptが、仕様に書いた動きの一部をしていなかった。アイテムを選んでもメニューが閉じず、Tabで外へ出てもメニューが開いたままだった。アイテムを選ぶと閉じてTriggerにフォーカスを戻し、TabとShift+Tabでは、フォーカスが移ってから閉じるようにした。アイテムの処理がフォーカスを別の場所へ移したときは、Triggerに戻さない。EscapeとTabは、フォーカスがTriggerにあるときと、メニューの余白を押したあとにも効く。余白を押すと、フォーカスは、メニューを含む領域（スクロールする本文など）へ移るか、どこにも無くなる。メニューの外を右クリックしたときも閉じる。メニューが処理したEscapeは、外側のModalやDrawerに渡さない。これまでは、Drawerの中のメニューでEscapeを押すと、Drawerも一緒に閉じた。`aria-disabled="true"` のアイテムは、押しても何も起きないようにした。アイテムの `<button>` には `type="button"` を足した。フォームの中に置くと、アイテムを選ぶたびにフォームを送信していた。
- `components/datepicker.md` のカレンダーを閉じるEscapeが、外側のModalやDrawerにも届き、両方が閉じていた。処理したEscapeを外側に渡さないようにした。かな漢字変換を取り消すEscapeでは閉じない。Tabでカレンダーの外へ出ても、カレンダーが開いたまま残っていた。TabとShift+Tabで外へ出ると閉じるようにした。
- 文書の見本でボタンが呼ぶ関数が、同じ文書のJavaScriptに定義されているかを、テストで確かめるようにした。
- Toast・Modal・Dropdown・Date Pickerの見本を、実ブラウザで操作するテストで確かめるようにした。
- 文書のHTMLの見本163個のうち35個が、Melta自身のlintで違反になっていた。写した画面は、必ずlintで止まった。49個のボタンに、押せる範囲を縦44pxに広げる指定を足した。見た目の寸法は変わらない。`disabled` のボタン5個には `aria-disabled="true"` を、そのうち処理中の3個には `aria-busy="true"` も足した。`components/toggle.md` は、lintが見ないSmallの見本にも同じ指定を足し、設定リストの押せない見本に抜けていた `disabled` を足した。`components/card.md` の保存ボタンは、`bg-blue-700` をMeltaの主色に変えた。テーマを読み込んでいない画面でも、同じ色で表示される。
- `DESIGN.md` のQuick Referenceのうち、CTAボタン（MとS）・サブボタン・Icon+Textボタンの4行に、押せる範囲を縦44pxに広げる指定を足した。この4行を写したボタンも、lintで止まっていた。
- 見本と食い違っていた説明を直した。`components/pagination.md` は、40pxのボタンを44px相当と書いていた。`components/button.md` と `foundations/accessibility.md` は、押せる範囲を40pxや32pxでよいと読める書き方だった。`components/toggle.md` には、縦に並べるときにあける間隔を足した。
- 文書のHTMLの見本が、Meltaのlintに違反していないかを、テストで確かめるようにした。
- lintが、末尾に `!` を付けたclassを見逃していた。Tailwind CSS 4はimportantを `text-black!` のように末尾へ書く。この書き方にすると、`text-black`、`shadow-lg`、`border-gray-100` など、完全一致で判定する禁止ルール12件を素通りしていた。先頭に付けた `!text-black` と同じく検出するように直した。`check_html`、lint CLI、hook、`melta-ds-mcp/lint` のどれも同じ結果を返す。`check_rule` は、文脈しだいで違反になる6件も条件付きで返す。Tailwind CSS 3ではこの書き方のclassはCSSを出さないが、同じく違反として報告する。
- 独自の `rules.json` を使う場合、classの照合は、variantとimportantの `!` を外した残りに対して行う。`pattern` の末尾に `!` を書いたルールは一致しなくなる。先頭に書いた `!` は以前から一致しない。
- `components/checkbox.md`・`components/radio.md`・`patterns/form.md` の見本に、主色が付いていなかった。`text-primary-500` は、Tailwindのformsプラグインが無いと効かない。`accent-primary-500` に変え、大きさを16pxにそろえた。`components/radio.md` の専用CSSは、無くても使えるようになったので任意にした。
- `components/toggle.md` の基本の見本は、押してもつまみだけが動き、背景の色が変わらなかった。`aria-checked:` で切り替わるようにした。OFFの色は、契約と同じ `bg-slate-300` にした。
- `components/tabs.md` の矢印キーの処理が、見本につながっていなかった。タブリストの `onkeydown` に付け、underlineとbarのどちらでも、矢印キー・Home・Endで移れるようにした。`aria-disabled` だけを付けた、選べないタブも飛ばす。underlineで選んだタブの文字が、マウスを乗せている間、主色にならなかったのも直した。barの印は、色をTailwind CSS 4のテーマの変数で指定していて、Tailwind CSS 3の画面では見えなかった。classで描くように変えた。
- `components/datepicker.md` のカレンダーで日付を選ぶと、フォーカスがどこにも無くなった。開いたボタンに戻すようにした。矢印キーは月の端で止まらず、前後の月へ移る。PageUpとPageDownは、前後の月の同じ日へ移る。Tabで止まる日付は1つにした。カレンダーは、開くたびに、選択済みの日付か今日のある月から始まる。今日の印は、契約と同じ枠線にし、選択中の日付にも出るようにした。
- `components/copy-button.md` の見本は、§6のCSSを別に足さないと、コピーと完了のアイコンが両方とも表示された。CSSをやめ、Tailwindのclassだけで切り替わるようにした。
- `components/tooltip.md` の見本に、Meltaが配っていない `tooltip-top` が残り、幅がボタンに縛られていた。`tooltip-top` を外し、`w-max max-w-xs` を足した。
- `components/` の見本のうち、`type` の無い `<button>` すべてに `type="button"` を足した。フォームの中に写すと、押したときにフォームを送信していた。
- 見本の細かい値を、契約に合わせた。Accordionの角は `rounded-lg`、Badgeは `gap-1.5`、Buttonは `cursor-pointer`。Toastに `aria-atomic="true"`、Alertに `aria-live`、Tableに `<caption>` を足した。
- 契約の見本を、1つずつ単独で使えるかテストで確かめるようにした。呼ぶ関数、指す `id`、CSSの出ないclassを見て、実ブラウザで、見本に書いてあるボタンを全部押す。
- リセットCSSの差し替えテスト（`npm run test:reset-vrt`）が、契約の見本36個のうち20個を見ていなかった。全部を見るようにした。このテストが読む `scripts/ds-config.js` は、引用符が抜けて構文エラーになり、設定が効いていなかった。生成器を直した。Bootstrapのリセットが `<hr>` を薄くするのを、`scripts/ds-theme.css` で打ち消した。
- `foundations/theme.md` のダークモードのCSSは、写しても暗い配色に切り替わらなかった。CSSに無い `@mixin` で暗い色を呼んでいて、Tailwind CSS 4のビルドで何も言わずに消えていた。`light-dark()` と `color-scheme` を使い、明るい色と暗い色を1か所に並べる形に直した。OSの設定に合わせて切り替わり、`<html>` の `data-theme` で明暗のどちらかに固定できる。`dark:` のclassと `text-body` も、同じ切り替えに従う。これまではこのCSSを置くと、明るい画面の中の暗い領域に置いた部分テーマのCardが白くなった。これも起きない。トークンにあるのに抜けていた `--text-accent` と `--text-on-accent` を足し、どこからも読まれない `--shadow-color` と `--shadow-opacity` を外した。classの書き方の見本を足し、文書の値がトークンと同じことと、明暗の切り替わりを、テストで確かめるようにした。
- 成功・警告・エラーの文字が、白や薄い色の面で読みにくい所があった。2026-07に赤を1段濃くしたとき、契約と一部の部品・手本は直したが、残りの文書と手本に前の色が残っていた。`patterns/form.md` のエラー文と必須の印は `text-red-600` に、`components/dropdown.md` と `components/list.md` の「削除」、`components/sidebar.md` の通知の数は `text-red-700` にした。`foundations/color.md` は、3つの文字の色を `tokens.json` と同じ `-700` に、暗い画面では `-300` にそろえ、エラーの面とドットの色を今の赤にした。`examples/` の4ページの文字も直した。入力欄の状態の表と `components/radio.md` の専用CSSは、エラーの枠と輪を今の赤にそろえた。成功と警告のアイコンは、3:1でよいので変えていない。
- 状態の色の文書の表が `tokens.json` と同じか、文書と手本に無くなった色が残っていないか、見本の文字が読める濃さかを、テストで確かめるようにした。
- 文字とアイコンが、決まりの濃さに届かない所があった。決まりは、文字が4.5:1以上、アイコンと枠が3:1以上。`components/tabs.md` のbarの選んでいないタブは、白い面に `text-slate-400` で2.56:1だった。`text-slate-500` にし、マウスを乗せたときは `text-slate-700` にした。契約の `bar-inactive` も同じ色にした。Alert・Toast・Tagの×は、薄い色の面に `-400` で1.61〜2.71:1だった。成功・警告・エラーは `-600`、主色は `text-primary-500`、灰色は `text-slate-500` にし、マウスを乗せたときの色も濃くした。モーダルの警告のボタンは、`bg-amber-600` に白い文字で3.19:1だった。1段濃い `bg-amber-700` にし、マウスを乗せたときは `bg-amber-800` にした。`components/button.md` の表と `foundations/color.md` にも、警告のボタンを1段濃くすると書いた。Brand Outlineのボタンは、マウスを乗せて面が `bg-primary-50` になる間、文字が `text-primary-500` のままで4.12:1だった。面が薄い青になる間は `text-primary-600` にした。契約の `brand-outline` にも `hover:text-primary-600` を足した。`patterns/interaction-states.md` の失敗と完了のアイコンは `-600` に、`components/stepper.md` のこれから進む手順の番号は `text-slate-600` にした。`components/tag.md` の入力欄の例の文字は `placeholder:text-slate-500` にし、`patterns/form.md` の横並びの検索フォームには、抜けていた同じ指定を足した。指定が無いと、例の文字の色はTailwind CSS 3と4で変わる。`examples/` の8ページの同じ所も直した。主色を独自に決めているページは、そのページの色で比を計算した。
- `DESIGN.md` の先頭の部品の一覧は、マウスを乗せたときの色として、背景色だけを出していた。乗せたときに文字色も変わる部品は、一覧だけを読むと、普段の文字色と乗せたときの背景色の組に見えた。Brand Outlineのボタンなら4.12:1になる。乗せたときの文字色も出すようにした。
- 文書の見本の文字・入力欄の文字・アイコンが、決まりの濃さに届いているかを、テストで確かめるようにした。これまでは、成功・警告・エラーの文字だけを見ていた。入力欄は、入れた文字と例の文字を見る。アイコンは、アイコンだけで押せるものと、成功・警告・エラーの色のものを見る。マウスを乗せたときの色は、その部品に乗せた場合と、外側の行やカードだけに乗せた場合を見る。`primary-500` と白の組は、ブランドの色を優先して維持すると決めているので通す。`examples/` のページは、これまでどおり成功・警告・エラーの文字だけを見る。

## [1.10.0] - 2026-12-08

### Changed

- Web Cardに独自配色を適用するには、親に `data-melta-card-theme` を付け、面・文字・境界・フォーカス色をまとめて指定する。明示していない領域には従来の明色の面と境界を使い、本文の既定をslate-700とする。独自配色の領域には `color-scheme` も指定し、不足した色の明暗を揃える。
- npmのレシピを実行時に参照する利用者は、更新時にCardのJSONをTailwind 4の `@source` に加える。HTMLをコピーした画面は、外枠と内側の固定文字色・操作のクラスを一緒に移行する。テーマ機能の対象はTailwind CSS 4。カード外枠に付ける `a11y.focusRing` はoutlineを使う。配布版 `DESIGN.md` の「Web Card の配色」に両方の導入例がある。

## [1.9.2] - 2026-12-08

### Changed

- AI向け設計ガイドに、セクション見出しと短い補足文の標準間隔を8pxと定め、レイアウト作例を揃えた。ページ冒頭の大きなタイトルとリード文には12pxも選べる。
- 共通の必須原則を守ったうえで、利用先の画面・項目に固有の指定を適用する方針を明記した。不要な補助ラベルや文末の言い直しを省く例と、料金など判断に必要な情報を残す方針を加えた。
- ページヘッダーの作例で、ボタンの見た目の高さを保ちながらタップ領域を縦44pxに広げた。

## [1.9.1] - 2026-10-10

### Changed

- **1.9.0 と同じ内容を 1.9.1 として再発行** — 1.9.0 は `npm publish` が受理され、version 単体の URL・`dist-tags`・
  MCP Registry では見えるのに、`npm install` / `npm view` が読むパッケージ一覧（packument）に 5 時間以上
  載らず、`npm install melta-ds-mcp@1.9.0` が `notarget` になった（npm の status page に incident なし）。
  同じ版は再 publish できないので patch を上げる。コードの変更は無い
- **`package.json` の `bin` を `./dist/...` → `dist/...`、`repository.url` を `git+https://` に** — 1.9.0 の
  publish 時に npm が自動で正規化して警告を出した（`npm pkg fix` の結果と同じ）。公開物の `bin` は
  1.8.0 以前から正規化後の形で入っていたので、挙動は変わらない

## [1.9.0] - 2026-10-10

### Changed

- **`melta-ds-mcp/lint-core` を互換 entry に格下げ** — `lintSource()` は class + html-attr lint までで composition を
  含まないため、CI / check_html と同じ判定にならない。entry は壊さずに残し、新しく組み込むなら
  `melta-ds-mcp/lint` を使うよう `docs/distribution.md` の entry 規約を書き換えた（2026-08-17 に「未解決」と
  記録していた項目を解決済みにした）。lint CLI の本体は `scripts/design/lint-generated.ts` から
  `src/cli/lint-generated.ts` へ移した。旧パスは import するだけの shim として残すので、
  `npm run design:lint-generated` と CI の呼び方は変わらない
- **DESIGN.md の公式 linter を `@google/design.md@0.4.0` へ更新** — 0.3.0 から findings は同数（errors 0 / warnings 12 / infos 1）で、
  CI ゲートの判定は変わらない。0.4.0 の `omitted` frontmatter（意図的に省いた区分の宣言）は、
  5 区分すべてを持つ melta には不要なので使わない
- **benchmark に `mcp-only` 条件を追加し、既定モデルを `claude-opus-5-5` へ更新（benchmark protocol v3）** —
  `mcp-only` は静的 context を `DESIGN.md` の Quick Reference 節だけに縮め、MCP tools と initialize
  instructions に委ねる。`full→mcp-only` の差で「短い入口 + 必要な契約は MCP で取る」経路を測る。
  Quick Reference 節が切り出せないときは全文へ fallback せず落とす。`full→mcp-only` の差は「全文 + 要約」を
  「Quick Reference」に置き換えた処置全体の差で、prose の効果そのものとは読まない。anthropic provider は
  `refusal` で停止した生成を「拒否」として失敗と別に数え（空の本文を採点しない）、report は条件別の拒否数を
  併記し、採点できた prompt の集合が違う 2 条件の限界寄与を「比較不能」にする。judge は同じ provider を使うので
  `refusal` で中断するようになった（`docs/judge.md`）。1 ターンの `max_tokens` を 16000 に上げ、provenance に
  `effort: null / effortSource: "api-default"` を記録する（省略の記録。モデルごとに API 既定が違う）。
  judge の temperature 非対応表に `claude-opus-5-5` / `claude-sonnet-5-5` / `claude-haiku-5-5` を追加
  （judge の既定 `claude-opus-4-6` は据え置き）

### Added

- **`melta-ds-mcp/lint` — composition 込みの単一 lint API** — `lint(source, { sourceType })` は class + html-attr lint に、
  `sourceType: "html"`（既定）なら composition lint（ネスト modal / interactive 内 interactive 等）まで足して
  `{ passed, errorCount, warnCount, violations, sourceType }` を返す。MCP `check_html`・CI の lint CLI・
  PostToolUse hook・benchmark の採点（`design/benchmarks/score.ts`）もこの関数を呼ぶように寄せたので、
  npm 経路の消費者も同じ判定を持てる（これまでは
  `lint-core` の `lintSource()` だけが公開されていて、ネスト modal 等が npm 経路でだけ素通りしていた）。
  `sourceTypeForPath(path)` で拡張子から sourceType を決められる。判定一致は `tests/lint.spec.ts`、
  配布物で composition が効くことは `npm run check:pack` が検査する
- **`melta-lint` bin** — lint CLI（`dist/cli/lint-generated.js`）を npm に同梱した。`melta-ds-mcp` を依存に
  入れたプロジェクトは `npx melta-lint <file...>` で CI gate と同じ検査（error で exit 1、`--baseline` の
  warn ラチェット、`--hook` の PostToolUse JSON）を node だけで回せる。依存に入れずに打つときは
  `npx -p melta-ds-mcp melta-lint` と書く（`melta-lint` という名前の npm パッケージは melta の配布物ではない）
- **`melta-lint --hook` が stdin の PostToolUse JSON を直接読む** — 引数なしの `--hook` は stdin を JSON として読み
  `tool_input.file_path` を検体にする（`src/utils/hook-input.ts`）。これまでは bash の wrapper が grep で
  `"file_path"` を抜いていて、値の `\"` や `\\`、`tool_response` 側の同名キーで取り違えた。wrapper は
  「対象拡張子の文字列が無ければ起動しない」足切りと実行経路の選択だけを持ち、stdin はそのまま CLI へ流す。
  plugin 配布では wrapper を介さず `node .../dist/cli/lint-generated.js --hook` だけで hook が成立する。
  テスト・ベンチマーク・検証用パスの除外は CLI 側（`isExcludedHookPath`）へ移した。`--hook <file>` は従来どおり
- **PostToolUse hook を dist 優先にする** — `scripts/design/hook-check-rule.sh` は `dist/cli/lint-generated.js` が
  あれば `node` で叩き、無ければ従来どおり tsx で `src/cli/lint-generated.ts` を叩く。npm / plugin 配布では
  tsx も TS ソースも無いため。どちらも無いときと、CLI が起動に失敗したときは「未検査」を通知する
  （出力なし = 合格と区別できるようにする）。経路の選び方は `tests/hook-wrapper.spec.ts` が build 状態に
  依存しない stub で固定する
- **MCP Registry への公開を GitHub Actions に移す（`.github/workflows/mcp-registry.yml`）** — Registry の
  `io.github.tsubotax/melta-ui` が 1.3.0（2026-06-13）のまま止まり、npm は 1.8.0 まで進んでいた
  （2026-10-09 に 1.8.0 を手動公開して解消）。`npm publish` の後に
  `gh workflow run mcp-registry.yml -f version=X.Y.Z` を打つと、版の照合 → Registry に公開済みならスキップ →
  npm に出るまで最大 5 分待つ → GitHub OIDC で `mcp-publisher publish` まで進む。押し忘れは毎日の定期ジョブが
  npm の latest と Registry を比べて赤で知らせる（公開はしない）。判定は `npm run check:registry`
  （`scripts/design/mcp-registry-precheck.ts`）

## [1.8.0] - 2026-09-27

### 同梱 contracts を 0.10.0 へ更新（Dark パレット + 0.9.x の Header / Card）

npm の 1.7.0 は contracts 0.8.1 を同梱したままで、MCP（`get_token` / `get_component` / `check_html`）が
0.9.0（Header centered / navigation）・0.9.1（Card / Skeleton の影なし）・0.10.0（Dark トークン）を
配れていなかった。0.9.x は main を経由せず公開されていたため、PR #19 で main に取り込んでから
PR #21 で 0.10.0 をまとめた。

### Changed

- **Dark のセマンティックトークン 11 値をニュートラルな暗色へ更新（melta-contracts 0.10.0）** —
  Slate の青みを外し、Substack の Dark 配色を参考に `bg-page` `#161718` / `bg-surface` `#1b1c1d` /
  `bg-page-alt` `#232525` / 本文 `#eeeeee` / `text-muted` `#a3a3a3` / `border-default` `#373839` /
  `border-strong`・`input-border` `#777777` へ。Light・Primary・status は不変。
  Dark トークンの `tailwind` は Slate の固定クラスと値が一致しなくなるため、CSS 変数参照
  （`bg-[var(--bg-page)]` など）に変更。値の変更のみで互換判定は compatible だが、Dark を使う
  全消費者の見た目が変わるため minor で出す。
- **Card の影なし（`elevation: none`）で、action / link の押下を枠の強調で表す** — 0.9.1 では押下の差分が
  影（sm→md）だけで、影なしにすると押しても見た目が変わらなかった。`elevationOptions.none.pressedStyle`
  で `borderColor` を `primary-300`（web の link hover と同じ色）に切り替える。melta-app 側の追随は別途。
- **Header の `appNote` に、centered / navigation が melta-app 未実装であることを明記** — 0.9.0 で
  `appStatus: implemented` のまま 4 variant を公開したが、melta-app の実装は default / actions のみ。

### Added

- APP Card / Skeleton に影なし指定の契約とレシピを追加。既定の影は維持する（melta-contracts 0.9.1 で公開済み）。
- APP Header に centered / navigation variant を追加（中央タイトル、左右 44 以上の等幅スロット、
  navigation は下に hairline）。header 契約 0.3.0（melta-contracts 0.9.0 で公開済み。この節への記載漏れを補記）。

### Fixed

- **reset-vrt の `kiso.css` 差分（CI Linux 限定・毎回 31548px）を解消し、job を required へ昇格** —
  `design-check.yml` の `reset-vrt` job は 2026-07-19 の新設から一度も green になっておらず、
  `continue-on-error: true` で non-blocking だったため 2 か月気づかれなかった（main の 32 run 連続 fail。
  落ちるのは 6 本中 `kiso.css` の 1 本だけで、ローカル macOS では 6 passed）。原因は kiso.css の
  `:where(:root){ scrollbar-gutter: stable }` が Linux のクラシックスクロールバー環境で
  スクロールバー幅ぶんの余白を予約し（`fullPage` 撮影でスクロールバー自体が出なくても予約は効く）、
  本文幅が縮んでページ全体が再レイアウトされていたこと。Host-Reset Defense
  （`tools/generate-css.ts` の `hostResetDefense`）に 4 項目目として
  `html { scrollbar-gutter: auto; }`（melta の規範 = ブラウザ既定。`:where()` は specificity 0 なので
  `html` が読み順に関係なく勝つ）を追加して塞ぎ、`continue-on-error` を削除した（#14 / #17）
- **reset-vrt の失敗時に diff / baseline / with-reset の PNG が artifact に残るようにした** —
  `testInfo.attach(name, { body })` はデフォルトの list reporter だと中間ファイルを作らないため、
  `test-results/` を upload しても `error-context.md` しか入らず差分の位置が確認できなかった。
  `testInfo.outputPath()` へ書き出してから `{ path }` で attach する形に変更（#14）
- **judge の適合 fixture がタップ領域拡張を持たず composition lint で error 1 件だった問題**
  （`BTN_MIN_TAP_TARGET`）— `design/judge/fixtures/negative-control.conforming.html.txt` の送信
  ボタンに `relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2`
  を付与し（button recipe 準拠。`h-10` の見た目は変えずタップ領域だけ 44px へ）、`lintSource` /
  composition ともに error 0 にした。「規範に適合した対照」の看板と lint 結果の矛盾を解消
  （`tests/judge.spec.ts` の期待値は既知 1 件の固定から `[]` へ。増えたら落ちる。#15）

## [1.7.0] - 2026-09-06

### 同梱 contracts を 0.8.1 へ更新（ルール 107 本目 + engine の空白属性の締め）

npm の 1.6.0 は contracts 0.8.0 相当（106 ルール）を同梱したままで、MCP（`get_rules` /
`check_html`）が `A11Y_NAV_ARIA_LABEL_REQUIRED` と dom-attr-required 系ルールの空白属性の
扱いを配れていなかった。同時期に入ったスキル配布と `.cursor/` の整理はリポ側の変更で、
npm パッケージ（`files`）には含まれない。

### Added

- **`A11Y_NAV_ARIA_LABEL_REQUIRED`（ルール 107 本目）** — `<nav>` / `role="navigation"` に
  アクセシブルネーム（`aria-label` または `aria-labelledby`）が無いと error。スクリーンリーダーの
  ランドマーク一覧で複数のナビゲーションを区別できないため、nav が 1 つの画面でも常に付与する。
  detector=composition / kind=dom-attr-required の自動検出（lint / MCP `check_html` / PostToolUse
  hook が同経路で発火）。design-review skill の checklist にあった `[評価不可候補: ルール無し]` を
  1 件解消し、静的自動検証は 48 / 106 → 49 / 107（composition 7 → 8）になった
  （contracts 0.8.1。sidebar / breadcrumb / pagination の contract から参照）
- **`.agents/skills/` に design-review / ban-pattern / build-screen を symlink で配布**（Cursor /
  Codex が `.agents/skills/<name>/SKILL.md` から発見する）+ 入口の妥当性検査
  `tests/agents-skills-entry.spec.ts`（入口を別スキルへ張り替えても通る素通りを塞ぐ）
- **design-review skill の checklist を `rules.json` から生成** — `npm run design:skill-index` が
  `skills/design-review/references/rules-index.md` を決定論生成し（`design:build` チェーン +
  CI freshness）、checklist の `[ID]` は実在するルールしか書けない構造に
  （`tests/skill-rule-refs.spec.ts`）。error → High / warn → Medium、ルール無しは「評価不可」

### Changed

- **composition engine: dom-attr-required 全 5 ルールで空白のみの属性値を不在扱いに** —
  `aria-label=" "` のように「書いてあるだけ」の属性が検査を素通りしていた穴を塞ぐ
  （`BTN_ICON_ONLY_ARIA_REQUIRED` / `TAG_X_ARIA_LABEL_REQUIRED` / `SKELETON_ARIA_BUSY_REQUIRED` /
  `A11Y_DISABLED_REQUIRES_ARIA` / `A11Y_NAV_ARIA_LABEL_REQUIRED`。lint / `check_html` /
  PostToolUse hook の同経路で発火。支援技術は前後の空白を詰めた名前を使うため空文字と区別しない）

### Workflow Skill `build-screen` — 画面 1 枚の生成を契約引き当てから自己検証まで 1 手順に

#### Added

- **`isCheckedByGeneratedLint()`（`scripts/design/coverage-stats.ts`）** — 生成物 lint（`lintSource` + composition = CI / hook / `check_html` / `design:lint-generated`）が**実際に検査する**ルールの述語。既存の `isStaticallyDetectable` との差は `requiresContext`（文脈依存の class ルールは context-free な生成物 lint から除外される）。実測 42 件で `check_html` の coverage と一致する

- **`skills/build-screen`（+ `.agents/skills/build-screen` symlink）** — `AGENTS.md` の「タスクベース読み込みガイド」で契約を引き当て → 最大 3 問の意図確認 → 生成 → Step 4 自己検証（MCP 経路 = `check_html` / CLI 経路 = `npm run design:lint-generated`。検査は最大 3 回）→ Step 5 報告（経路ごとに書式が違う。CLI 経路は `passed` も coverage も返らないので「未取得」と明記する。結論は error 0 / error 残り / 検査未完了の 3 分岐。評価不可は `automationStatus` 別 + 未宣言は「未分類」で ID 付きに）、までを 1 本の手順にした Workflow Skill。参照の実体は MCP と contracts に置き、表や仕様は複製しない（drift させないため）
- **`tests/build-screen-skill.spec.ts`（7 本）** — frontmatter の形（引用符つき / 大文字混じりでも Claude Code 拡張キーを拒否、description はブロックスカラー禁止）/ SKILL.md が参照するリポ内パス・npm script・MCP ツール名・ルール ID の実在 / Step 3 の「Step 4 が拾う例 / 拾わない例」が生成物 lint の実際の検査条件と一致 / AGENTS.md の見出しと引き当て表の実在 / 「やらないこと」5 項目の個別存在 / Step 5 の報告 3 分岐と coverage 捏造文言の不在 / Step 2 の質問集合がちょうど Q1〜Q3。手順書が指す先が消えても、記法を変えて抽出を空振りさせても、無言で成立しないようにする

### `.cursor/` を「値を持たないポインタ」へ（並行正典の解体）

`.cursor/rules/` の 3 本は tokens / component contract の値を手書きで複製した第二の正典で、
最終更新 2026-07-15 のまま drift 検査の外にあった（`melta-ui.mdc` の原則「セマンティックな
背景クラスを使う」と `components.mdc` の全レシピが矛盾したまま半年並んでいた）。値を配るのは
contracts / llms.txt / MCP の仕事なので、Cursor 向けには所在ポインタ 1 本と MCP 設定だけを残す。

#### Added

- **`.cursor/mcp.json`** — Cursor は Claude Code の `.mcp.json` を読まないため、`mcpServers` を
  同一内容で置く。clone した Cursor ユーザーに同じサーバーの設定が同梱される（有効化は Cursor
  側の操作に従う。公式 docs はプロジェクト設定の検出後に承認を挟むかを明記していない）
- **`tests/cursor-entry.spec.ts`** — ①追跡されている `.mdc` はポインタ 1 本だけ ②frontmatter を
  YAML としてパースし（`yaml` を devDependency に追加）、Cursor が解釈する 3 キーのみ・重複なし・
  `alwaysApply` は boolean の `true`・`description` は非空の文字列 ③frontmatter と本文に
  値が無い ④参照するリポ内パスが git 管理下に実在する ⑤MCP ツールの列挙が `src/server.ts` と
  集合として完全一致 ⑥`.cursor/mcp.json` と `.mcp.json` の `mcpServers` が deep-equal。
  ③の禁止語彙は**実行時に SSOT から導出する**（`tokens.json` の `tailwind` / `cssVar` / 色の
  `value` / 色スケール名 + contract `htmlSample` の class + `rules.json` の `pattern` 系。
  禁止側にしか無い `text-black` のような語はルールから拾い、色名には `bg-` / `text-` 等の
  ユーティリティ接頭辞を明示展開する）。手書きの語彙表を置くとそれ自体が第三の正典になるため。SSOT に無い値（`16px` / `rgb(...)` / 未知パレット / キーワード色）は
  汎用リテラルで、見た目が同じ非 ASCII ハイフンによる回避は NFKC 正規化 + 畳み込みで塞ぐ

#### Changed

- **`.cursor/rules/melta-ui.mdc` を所在ポインタへ書き換え** — frontmatter は `description` +
  `alwaysApply: true`（`globs` は廃止）。本文は `AGENTS.md` / `DESIGN.md` / `design/contracts/` /
  `.agents/skills/` の所在、値が競合したときの優先順位、`check_html` の位置づけ（lint-clean
  draft でありブランド承認ではない）だけを持つ
- **README.md / README.en.md** の前提条件表と clone 経路（経路 B）に `.cursor/mcp.json` を明記
- **AGENTS.md** に「Cursor 固有の入口は `.cursor/`、仕様・値は置かない」を追記

#### Removed

- **`.cursor/rules/color-system.mdc` / `.cursor/rules/components.mdc`** — tokens / component
  contract の値の手書き複製。同じ内容は `design/contracts/` と `llms.txt`、MCP（`get_token` /
  `get_component`）が配っており、複製側だけが検査の外だった

## [1.6.0] - 2026-08-06

### 同梱 contracts を 0.7.0 へ更新（W5 契約層の配信）

npm の 1.5.0 は contracts 0.6.0 相当のデータを同梱したままで、MCP（get_token / get_rules /
check_html）が以下の更新を配れていなかった。データ同期のためのリリース（コード変更なし）。

#### Changed

- **dark の `bg-page-alt` = `#334155`** — 旧値 #1e293b は `bg-surface` と同値（コントラスト比
  1.00:1）で、Tag basic / TextField disabled がカード上で不可視になる実害バグだった
  （foundations/color.md の surface-tertiary と両モードで一致する値へ分離）
- **ルール 106 本** — 横断 a11y ルール `A11Y_MIN_TAP_TARGET_44` を新設（タップ標的 44pt の
  横断方針を accessibility カテゴリへ昇格。BTN_/TAG_X_MIN_TAP_TARGET はその実装形として相互参照）
- **recipes/app の button / textfield を `minHeight` 表現へ**（fontScale クリップ対策の契約側。
  button は `iconOnlyHeight` を追加し iconOnly の正方形固定を明示）、checkbox の description を
  「行の minHeight で 44 を確保」へ（hitSlop 方式は縦積みで当たり判定が重なるため）
- validate-tokens に背景セマンティックの同値衝突ガード（mode + 実値ピン止めの ALLOWED_SAME、
  fail-open しない）を追加。ds-theme.css の Host-Reset Defense ブロックを generator へ移設
  （手書き追加のままだと `npm run generate` で黙って消えていた）

## [1.5.0] - 2026-08-04

### 配布整備 — stale 配布の物理防止 + 公開 entry の明示 + vendor 経路の堅牢化

npm 上の 1.4.0 が 7/19 時点の contracts 0.5.0 を同梱したまま stale 化していた事故を受けた配布まわりの整備。あわせて、将来の engine / ruleset 分離に向けた非破壊の前準備を入れた。

#### Added

- **consumer pack smoke test（`npm run check:pack`）** — `npm pack` した tarball について、① registry の `melta-contracts` version とリポの contracts version の同期（registry が先行 = リポが stale なら fail、リポが先行なら「contracts を先に publish せよ」の warn、取得不能なら warn 継続）② 同梱スキーマ 3 種の存在と JSON parse ③ tmp consumer に `npm install <tarball>` して `melta-ds-mcp/lint-core`（公開 entry）と `melta-ds-mcp/dist/utils/lint-core.js`（互換 passthrough）の両 specifier で lint が発火するか、を消費者視点で検査する。CI（design-check）の必須ステップに追加（`scripts/design/pack-smoke.ts`）
- **`prepack` script** — pack / publish の直前に必ず `npm run build` が走る。dist の作り忘れによる空配布を封じる
- **`exports` フィールド** — `./lint-core` / `./package.json` の公開 entry を明示。既存の deep import（`melta-ds-mcp/dist/*` / `./design/*` / `./metadata/*`）は pattern で維持し非破壊。解決経路は実際の Node 解決器で検査（`tests/package-exports.spec.ts`）。**パッケージ名の bare import（`import "melta-ds-mcp"`）は非サポート** — `dist/index.js` は import しただけで stdio サーバーが起動する CLI entry であり、従来も server 起動の footgun だった。`bin` 起動に `.` エントリは不要なので公開 API にしない。`loader` も公開 entry には昇格させない（engine API の設計は将来フェーズ。`./dist/*` passthrough では従来同様に到達可能）
- **`--melta-root=<path>` 引数でのアセット root 差し替え** — 優先順位は `--melta-root` > `MELTA_ROOT` > パッケージ相対。MCP の起動コマンドに直接書けるようになった（従来の `MELTA_ROOT` 経路は完全互換で維持）。値なしの `--melta-root` は黙って fallback せず設定エラーで即時終了する
- **`setMeltaRoot(path)`** — アセット root の明示 API。root 解決は lazy 化し、`process.argv` の解釈は CLI entry（`src/index.ts`）だけの責務にした。loader が argv を無条件走査すると、テストランナーや埋め込み先ホストの同名オプションを誤採用しうるため
- **`design/schemas` を配布物に追加** — component contract / recipe / rule の 3 スキーマを公開資産化。vendor 先が自前の契約を melta のスキーマで検証できる
- **`design/contracts/package.json` を配布物に追加** — 同梱 contracts の version を消費者が確認できる
- root 差し替え経路のテスト補強 — fixture に `design/contracts/tokens.json` を追加し、`get_token` / `search` が root 差し替えで動くこと、`setMeltaRoot` が env より優先されキャッシュを破棄すること、CLI 起動 `--melta-root=<path>` で MCP サーバーが差し替え先のアセットを配ることを固定（`tests/mcp-server.spec.ts`）

#### Changed

- **`loadTokens` / `loadComponents` に診断付き try/catch** — アセット欠落時に生の ENOENT を投げていた経路を、期待パス・解決した root・`--melta-root` / `MELTA_ROOT` の案内を含むメッセージに統一（`loadRules` / `loadDesignConstitution` と同じ流儀）

#### Removed

- **`loadScreens` を削除** — `metadata/screens.json` を読む未使用の内部関数。src / scripts / tests のいずれからも呼ばれておらず、`loader` は公開 entry でもないため既知の消費者はゼロ。`metadata/screens.json` 自体は配布物として残す

## [1.4.0] - 2026-07-19

### 生成 UI の耐久性強化 — Baseline 線引き + disabled 併記 + 44px タップ領域 + リセットCSS VRT

外部の公開デザインシステムと実装例を調査し、melta が機械強制すべきと判断した 4 項目を導入。ルールは 99 → **105 件**、contracts は **0.5.0**（npm publish 済）。

#### Added

- **BASELINE_* ルール 5 件（warn）** — CSS/HTML 機能を Baseline **Widely available** に限定する原則を DESIGN.md 原則 8 に明文化し、AI が出しがちな未普及機能（Anchor Positioning / Invoker Commands / popover / View Transitions / text-box-trim）を denylist 検知。attr-lint に新 kind `attr-present`（開始タグ抽出 + 引用符内除去で属性値内の同名語を誤検知しない）
- **A11Y_DISABLED_REQUIRES_ARIA（warn）** — 契約既存の規範（button stateSpecs.disabled = `disabled` + `aria-disabled` 併用）を composition lint で HTML に機械強制。タブ順維持が要る文脈の `aria-disabled` 単独 + JS ガードパターンは DESIGN.md に注記
- **リセットCSS差し替え VRT**（`npm run test:reset-vrt`）— Normalize / Bootstrap Reboot / Tailwind Preflight / Eric Meyer / kiso.css の 5 種を melta スタックより前に注入し、pixelmatch threshold 0 + includeAA の literal 比較で **diff 0px** を検証。fixture は契約 htmlSample から実行時組み立て（コピー drift なし）、スナップショット無しの同一セッション内比較 + A/A 決定性テスト。CI には non-blocking で組み込み（安定確認後に required 昇格）
- **Host-Reset Defense 層（ds-theme.css）** — 監査で発見した 3 系統の漏れを封鎖: ① Reboot 系の body 直指定 font/color が Preflight の html レベル指定を貫通 ② Meyer 系の要素セレクタ `border: 0` が Preflight の `*`（specificity 0）に常勝して枠線消失 ③ kiso.css の日本語タイポプロパティ（text-autospace 等）継承でテキスト幅シフト
- **タップ領域拡張の受け入れテスト**（`tests/tap-target.spec.ts`）— ジオメトリ不変 / elementFromPoint 拡張帯ヒット / overflow クリップ制約 / disabled 無効化を実ブラウザで固定

#### Changed（contracts 0.5.0 / button 2.1.0）

- **BTN_MIN_TAP_TARGET を manual → composition 自動検出に昇格**（新 kind `dom-class-required` + `excludeWhen: icon-only`。無防備 error 43 → 42）。button 契約 sizes.small/medium に `after:` 擬似要素のタップ領域拡張を追加（見た目不変・実効 44px、WCAG 2.2 SC 2.5.5 Target Size (Enhanced) = AAA 水準）。touchTarget prose の「web は h-8 まで許容」との矛盾を解消。icon-only の幅拡張は第二弾
- 社内コーパス migration: aria-disabled 併記 10 箇所 + タップ領域拡張 167 箇所 + 契約 htmlSample 5 箇所（examples / docs/index.html / verification）
- 新規則で既存合法 HTML の判定が変わる変更を行動互換性破壊とみなし contracts を 0.5.0 に（プロジェクト判断。compat 機械分類は additive でも minor bump）

#### Added（contracts 0.4.3）

rally-nav（melta-app 初の dogfood 消費者）からのフィードバック 2 件をトークン契約に反映。

- **semantic color `text-accent`** — light `#2b70ef`（primary-500）/ dark `#6492ff`（primary-400）。タブ active 状態・リンク的テキスト用。`foundations/color.md` に既記載だった概念を tokens.json に契約化（light の 4.50:1 は 1.3.1 で明文化済みの axe 基準を踏襲）
- **fontSize `xxs`** — 10px / 0.625rem / lh 1.4。タブラベル等の最小ラベル専用（本文には使わない）。text contract に variant `xxs` 追加（text 0.2.0）

#### Removed

- **旧 tokens パス `tokens/tokens.json` を削除** — `design/contracts/` への移行時に互換 symlink として残っていたもの。最後の参照元だった `tools/` 4 スクリプトを SSOT 直参照に統一し、孤児化したため撤去（npm 配布物には元から非同梱）。復活は `npm run design:check` がファイル・symlink を問わず検出する（`design/authority.md` の移行ルール 6）

## [1.3.1] - 2026-07-03

### DESIGN.md 品質ループ（Google 公式ツール導入 + contrast 判断）

手順の言語化は `docs/designmd-quality-loop.md`（他 DS へ移植可能なプレイブック）。

#### Added

- **DESIGN.md components 全量生成** — front matter の components を recipes/web 全 variant から抽出生成（2 → 85 個）。色は token 参照優先 + 未知色 fail-loud（`scripts/design/export-designmd.ts`）
- **Google 公式 linter を CI ゲート化** — `@google/design.md@0.3.0` で spec 準拠 / token 参照 / WCAG contrast を検証。errors 0 をゲート、warnings はデザイン判断の題材としてレポート（`npm run design:designmd-lint`）
- **DESIGN.md にコントラスト境界の意図宣言** — `primary-500 × 白` の 4.50:1 は axe 基準（pass）を採用して意図的に維持、と原則 2 直下に明文化

#### Changed（contracts 0.4.1）

- **danger ramp を一段シフト** — base `#ef4444` → `#dc2626`（白文字 3.76 → 4.83:1 で AA 通過）、text-light `#dc2626` → `#b91c1c`。warning 系と同じ base=600 番手 / text=700 番手構造に統一し、従来のラベル不整合も解消
- **primary-50 背景の文字を primary-600 に** — lighted ボタン / avatar initials / sidebar active（4.12 → 5.85:1）。docs / examples 123 箇所追従
- MCP パッケージ（melta-ds-mcp 1.3.1）と melta-app 0.4.1 同期で web / APP / MCP の全配信面に伝播

#### Fixed

- `design:build` の生成順序 — export-designmd が export-recipes より先に走り、recipe 由来の components が 1 周遅れるバグ

## [1.2.0] - 2026-04-11

### AI-Ready 2.0 アーキテクチャ

CLAUDE.md 一枚に全部入りだった v1 から、3 層分離（憲法 / 仕様 / 検証）の v2 に移行。

#### Added

- **DESIGN.md** — AI が最初に読むデザイン憲法 + Quick Reference（8.6KB）
- **design/contracts/** — 機械可読な SSOT
  - `tokens.json` — 99 デザイントークン（旧 tokens/ から移動）
  - `rules.json` — 89 禁止ルール registry（ID + severity + detector）
  - `components/*.contract.json` — 28 コンポーネント contract（全件 enriched）
- **design/schemas/** — rule + component-contract の JSON Schema
- **design/authority.md** — Source of Truth 宣言
- **scripts/design/**
  - `validate.ts` — Schema 検証 + ルール整合 + tokenRef 確認（`npm run design:check`）
  - `drift-check.ts` — ドキュメント ↔ contracts の drift 検出（`npm run design:drift`）
  - `build-legacy.ts` — contract → metadata/components.json 互換生成（`npm run design:build`）
  - `update-showcase.ts` — showcase の数値を contracts から自動更新
  - `hook-check-rule.sh` — PostToolUse hook で HTML 禁止パターン自動検出
- **tests/showcase.spec.ts** — Playwright + axe-core（9 テスト）
- **design/benchmarks/** — Agent benchmark（5 standard + 3 red-team prompt + rubric）
- **.github/workflows/design-check.yml** — CI で design:check + drift + test を自動実行

#### Changed

- **CLAUDE.md** — 18KB → 5.5KB（-70%）。デザイン仕様を DESIGN.md に委譲、作業手順書に変身
- **src/utils/loader.ts** — ハードコード 19 件 → `rules.json` 読み込み（32 パターン自動検出、fail-fast）
- **metadata/components.json** — 手書き → contracts から 100% 生成
- **foundations/prohibited.md** — SSOT を `rules.json` に移譲。人間向け解説文書に格下げ
- **docs/index.html** — AI-Ready 2.0 セクション追加、数値を contracts から自動反映、読み込みモード更新
- **README.md** — 2.0 アーキテクチャに全面書き直し

#### Fixed

- MCP check_rule のパターン乖離（prohibited.md 76 件 vs loader.ts 19 件 → rules.json 89 件に統一）
- showcase のハードコード数値 drift（version, コンポーネント数, トークン数, ルール数）
- checkbox/radio contract の不要な aria-checked 指定
- select contract の role を native control に合わせて修正

---

## [1.1.1] - 2026-03-25

- docs/index.html レスポンシブ対応
- 作業用画像削除（3.8MB 削減）
- デプロイ手順を CLAUDE.md に追記
- OGP バリエーション追加

## [1.1.0] - 2026-03-20

- 初回公開
- 28 コンポーネント + 10 ファウンデーション + 5 パターン
- MCP サーバー（get_token / get_component / check_rule / search）
- Showcase サイト
- 12 サンプルページ
