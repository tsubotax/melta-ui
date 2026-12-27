# Card

> カードコンポーネント仕様。
> Tailwind CSS 4

---

## 1. 原則

- **カードは関連する情報をグループ化するコンテナ**: 視覚的な境界を持つことで、情報のまとまりを明示する
- **1カード1コンテキスト**: 1つのカードに詰め込みすぎない。複数のコンテキストは複数のカードに分割する
- **視覚的階層**: タイトル → 説明 → アクションの順で情報を配置し、読み取りやすさを担保する
- リンクカードのホバーは境界色、アクションカードのホバーは影で示す。

---

## 2. 解剖

```
┌──────────────────────────────────┐
│ [Image / Media]                   │  ← Optional
├──────────────────────────────────┤
│  Title                            │
│  Description                      │
│                                   │
│  [Meta]          [Action Button]  │
└──────────────────────────────────┘
```

| パーツ | 役割 | 必須 |
|--------|------|------|
| Container | カードの外枠。背景・ボーダー・シャドウで境界を示す | Yes |
| Image / Media | サムネイルやビジュアル要素 | No |
| Title | カードの主題を示すテキスト | Yes |
| Description | 補足説明文 | No |
| Meta | 日付、カテゴリ、著者などのメタ情報 | No |
| Actions | ボタンやリンクなどのインタラクション要素 | No |

---

## 3. パターン

### 基本カード
タイトルと説明のみのシンプルな構成。情報の表示に使用。

### メトリクスカード
数値を大きく表示するダッシュボード用カード。KPIやサマリー値の表示に使用。

### メディアカード
画像やサムネイルを上部に配置。ブログ記事やギャラリーに使用。

### アクションカード
フッターにボタンを配置。確認や操作を伴うコンテンツに使用。

### リンクカード
一覧から詳細へ遷移する主リンクを持つ。

---

## 4. 振る舞い

### 状態遷移

| 状態 | 視覚変化 | 備考 |
|------|---------|------|
| Default | 標準表示（`shadow-sm`） | 初期状態 |
| Hover | リンクは境界色、アクションは影が変わる | 静的カードは標準表示を維持する |
| Focus | フォーカスリング表示 | キーボード操作時 |

### リンクカード
- リンクカードはホバーで境界色を変える。主リンクが一つなら、擬似要素で面全体を押せるようにする
- 主リンクをカード内に置き、Tabで直接到達できるようにする
- グリッドでは外枠に `h-full flex flex-col`、末尾の項目に `mt-auto` を付けて高さを揃える。

### 静的カード
- ホバー効果なし。情報表示のみの場合に使用する
- カード内のアクションボタンは個別にインタラクションを持つ

---

## 5. アクセシビリティ

### 必須事項
- リンクカードの遷移先は内側の `<a href>` に指定する
- カード内のアクションボタンは個別にフォーカス可能にする
- テキストのコントラスト比は背景との間で 4.5:1 以上を確保する
- 画像には適切な `alt` 属性を付与する
- カードグリッドはキーボードで順序通りにナビゲート可能にする

### 禁止事項

> 共通: `foundations/prohibited.md`「カラー」参照

- リンクカード内にネストされたインタラクティブ要素を配置すること
- `alt` なしの画像をメディアカードで使用すること
- 色だけでカードの状態や種類を伝達すること
- カード上部や左端にカラーバー/カラーストライプを装飾として付けること（AI生成UIの典型パターン）

---

## 6. Tailwind サンプル

[Web Card の配色](../DESIGN.md#web-card-の配色) に独自テーマのCSSとnpm配布物を使う手順がある。

### 基本カード

```html contract=basic
<div class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm">
  <h3 class="text-xl font-semibold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">カードタイトル</h3>
  <p class="mt-2 text-base">カードの説明文がここに入ります。</p>
</div>
```

### メトリクスカード

```html
<div class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm">
  <p class="text-sm font-medium">月間アクティブユーザー</p>
  <p class="mt-1 text-3xl font-bold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">12,345</p>
  <p class="mt-1 text-sm text-emerald-700 in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))]">+12.5% 前月比</p>
</div>
```

### メディアカード

```html contract=media
<div class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] shadow-sm overflow-hidden">
  <img src="..." alt="画像の説明" class="w-full h-48 object-cover">
  <div class="p-6">
    <h3 class="text-lg font-semibold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">タイトル</h3>
    <p class="mt-2 text-sm">説明文</p>
  </div>
</div>
```

### アクションカード

```html contract=action
<article class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm hover:shadow-md transition-shadow">
  <h3 class="text-lg font-bold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">レビューの記録</h3>
  <p class="mt-2">前回のレビューで決めたことを確認できます。</p>
  <button type="button" class="mt-6 inline-flex min-h-11 items-center underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 in-data-melta-card-theme:focus-visible:outline-[color:var(--text-accent,light-dark(#2b70ef,#6492ff))]">履歴を開く</button>
</article>
```

フォーム内のカードに複数の操作を置く場合は、フッターにそれぞれのボタンを並べる。面全体を覆うリンクは付けない。

```html
<footer class="mt-6 flex justify-end gap-3 border-t pt-3 border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))]">
  <button type="button" class="min-h-11 px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 in-data-melta-card-theme:focus-visible:outline-[color:var(--text-accent,light-dark(#2b70ef,#6492ff))]">キャンセル</button>
  <button type="submit" class="min-h-11 rounded-lg bg-[color:var(--color-primary-500,#2b70ef)] px-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 in-data-melta-card-theme:focus-visible:outline-[color:var(--text-accent,light-dark(#2b70ef,#6492ff))]">保存</button>
</footer>
```

### リンクカード

```html contract=link
<article class="relative bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm hover:border-blue-300 in-data-melta-card-theme:hover:border-[color:var(--text-accent,light-dark(#95b6ff,#6492ff))] transition-all">
  <h3 class="text-lg font-bold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">レビューの記録</h3>
  <p class="mt-2">前回のレビューで決めたことを確認できます。</p>
  <a href="/reviews" class="mt-6 inline-flex min-h-11 items-center underline after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 in-data-melta-card-theme:focus-visible:outline-[color:var(--text-accent,light-dark(#2b70ef,#6492ff))]">記録を読む</a>
</article>
```

### リンクカードをグリッド内で揃える

リンクを見出しに置き、内容量が違うカードでも末尾の項目が同じ高さに来るようにする。

```html
<article class="relative bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm hover:border-blue-300 in-data-melta-card-theme:hover:border-[color:var(--text-accent,light-dark(#95b6ff,#6492ff))] transition-all h-full flex flex-col">
  <h3 class="text-lg font-bold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">
    <a href="/reviews" class="underline after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 in-data-melta-card-theme:focus-visible:outline-[color:var(--text-accent,light-dark(#2b70ef,#6492ff))]">レビューの記録</a>
  </h3>
  <p class="mt-2">前回のレビューで決めたことを確認できます。</p>
  <p class="mt-auto pt-3 text-sm text-slate-500 in-data-melta-card-theme:text-[color:var(--text-muted,light-dark(#64748b,#a3a3a3))]">更新日 10月1日</p>
</article>
```

### カードグリッド

```html
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  <div class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm">
    <h3 class="text-lg font-semibold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">カード 1</h3>
    <p class="mt-2 text-sm">説明文</p>
  </div>
  <div class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm">
    <h3 class="text-lg font-semibold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">カード 2</h3>
    <p class="mt-2 text-sm">説明文</p>
  </div>
  <div class="bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm">
    <h3 class="text-lg font-semibold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">カード 3</h3>
    <p class="mt-2 text-sm">説明文</p>
  </div>
</div>
```

## APPの影なし指定

`elevation="none"` は製品テーマがフラットな面を使う場合の明示指定。既定値 `default` は従来の影を維持する。none時は押下中も影を付けない。背景・余白は維持し、action/link の押下は枠を primary-300 に変えて表す。操作は引き続きprimaryActionで到達できる。
