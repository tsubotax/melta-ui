# Layout Patterns

> ページレイアウトの構成パターン。

---

## サイドバー + メインコンテンツ

最も一般的な業務ツールレイアウト。サイドバーにナビゲーション、メインにコンテンツ。

> サイドバーの仕様・HTMLサンプル・レスポンシブ対応は `components/sidebar.md` を参照。

```html
<div class="flex h-screen">
  <!-- サイドバー: components/sidebar.md 参照 -->
  <aside class="w-64 bg-white border-r border-slate-200 flex-shrink-0 flex flex-col">...</aside>

  <!-- メインコンテンツ -->
  <main class="flex-1 bg-gray-50 overflow-y-auto">
    <div class="max-w-5xl mx-auto px-6 py-8">
      <!-- コンテンツ -->
    </div>
  </main>
</div>
```

### ルール

- サイドバー仕様（幅・ナビアイテム・状態・レスポンシブ）: `components/sidebar.md` を参照
- 上の例は `lg:` 以上の形。`lg:` 未満でサイドバーを Drawer にたたむ画面は、`components/sidebar.md` の §6-3・§6-4 を使う
- メイン背景: `bg-gray-50`
- メインの幅: [サイドバー付きのアプリ画面](#サイドバー付きのアプリ画面)の表から用途で選ぶ
- サイドバーとメインの間隔はボーダーで分離（gap不要）

---

## ページヘッダー

ページタイトルとアクションボタンを横並びに配置。

```html
<div class="flex items-center justify-between mb-8">
  <div class="grid gap-2">
    <h1 class="text-3xl font-bold text-slate-900">請求書</h1>
    <p class="text-base text-body">過去12か月分の請求書を表示しています。</p>
  </div>
  <div class="flex items-center gap-3">
    <button type="button" class="relative after:content-[''] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 h-10 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-gray-50 transition-colors">
      エクスポート
    </button>
    <button type="button" class="relative after:content-[''] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 h-10 px-4 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 transition-colors">
      新規作成
    </button>
  </div>
</div>
```

### ルール

- ページタイトルは `text-3xl font-bold text-slate-900`
- 短い補足文が必要な場合はタイトルと `grid gap-2` でまとめ、8px空ける。[DESIGN.md のレイアウト](../DESIGN.md#レイアウト)
- アクションボタンは右寄せ。この作例では、既存の [BTN_MIN_TAP_TARGET](../design/contracts/rules.json) に従い、テキストボタンのタップ領域を縦44pxに広げている。
- ヘッダー下のマージンは `mb-8`

---

## セクション構成

ページ内のセクション区切り。

```html
<section class="mt-10">
  <div class="grid gap-2">
    <h2 class="text-2xl font-semibold text-slate-900">メール通知</h2>
    <p class="text-base text-body">変更は次回の配信から適用されます。</p>
  </div>
  <div class="mt-6">
    <!-- セクションコンテンツ -->
  </div>
</section>
```

### ルール

- セクション間マージン: `mt-10` 〜 `mt-14`
- セクション見出し: `text-2xl font-semibold text-slate-900`
- 見出しグループと続くコンテンツの間は `mt-6` の24pxを標準とする。

---

## コンテンツ幅

- 外枠は1サイト内で揃える。中身は、その内側で画面の目的に合わせて割る。
- 文章を読ませる列は、1行40字以内に収める。
- 地図や管理画面のように画面いっぱいを使うものは、外枠の対象外とする。

### 外枠と中身

記事、予約、一覧などのページに使う。幅は、左右の余白を含まない中身の幅。pxは、1remが16pxのときの値。

| 名前 | Tailwindクラス | 幅 | 使うところ |
|------|---------------|-----|-----------|
| 外枠 | `max-w-[70rem] mx-auto` | 1120px | 一覧、2列の画面の左右の端 |
| 読む列・入力欄 | `max-w-[40rem]` | 640px | 記事、規約、会話、入力欄 |
| 操作する列 | `max-w-[24rem]` | 384px | 予約、購入など、本文の横で操作する列 |
| 2列の間隔 | `gap-24` | 96px | 読む列と操作する列の間 |

- 左右の余白は外側の要素に、上限は内側の要素に付ける。同じ要素に付けると、余白の分だけ中身が狭くなる。余白は [responsive.md](responsive.md#4-コンテンツ幅とパディング) と同じ `px-4 md:px-6 lg:px-8`。
- 1行の字数は全角で数える。読む列には、本文の `text-base`（18px）で約35字入る。`text-sm`（15px）では40字を超えるので、長文に使うときは列を狭める。
- 640 + 96 + 384 = 1120。左右の余白を除いて70rem（1120px）取れる画面では、読む列を640pxのまま2列にできる。両方の列を無理なく並べられない画面では、1列に積む。
- ヘッダーは、外枠に揃える形と画面いっぱいに広げる形のどちらでもよい。1サイト内でどちらかに揃える。

> 外枠は、日本の18サイトの中央値。読む列は、記事8サイトの中央値648pxに近い値（2026-12-23に測定）。

### サイドバー付きのアプリ画面

外枠の対象外。メインの幅を用途で選び、上限と余白を同じ要素に付ける。幅は、左右の余白を含む。長い文章を置くときは、その中で読む列の幅に収める。

| パターン | Tailwindクラス | 幅 | 用途 |
|---------|---------------|-----|------|
| ナロー | `max-w-2xl` | 672px | フォームページ、設定画面 |
| ミディアム | `max-w-5xl` | 1024px | 一般的なコンテンツページ |
| ワイド | `max-w-7xl` | 1280px | ダッシュボード、テーブル |
| フル | `max-w-none` | 上限なし | 管理画面、特殊レイアウト |

共通: `mx-auto px-6 py-8` または `mx-auto px-8 py-12`。画面幅で余白を変えるときは [responsive.md](responsive.md#4-コンテンツ幅とパディング) の例に従う。例の `max-w-7xl` は、この表のワイドにあたる。

---

## 記事ページ

見出し・著者欄・本文を、外枠の中央の読む列に収める。

```html
<div class="min-h-screen bg-gray-50">
  <header class="bg-white border-b border-slate-200 px-4 md:px-6 lg:px-8">
    <div class="max-w-[70rem] mx-auto min-h-16 flex flex-wrap items-center justify-between gap-x-6">
      <a href="/" class="inline-flex items-center min-h-11 text-lg font-bold text-slate-900">サイト名</a>
      <nav aria-label="メインナビゲーション">
        <a href="/articles" class="inline-flex items-center min-h-11 text-sm font-medium text-body hover:text-slate-900 transition-colors">記事一覧</a>
      </nav>
    </div>
  </header>

  <main class="px-4 py-6 md:px-6 md:py-8 lg:px-8 lg:py-12">
    <div class="max-w-[70rem] mx-auto">
      <article class="max-w-[40rem] mx-auto break-words">
        <h1 class="text-2xl md:text-3xl font-bold text-slate-900">朝の支度を10分短くする</h1>
        <div class="mt-2 sm:mt-3 flex flex-wrap gap-x-4 text-sm text-slate-500">
          <span>山田 花子</span>
          <time datetime="2026-12-23">2026-12-23</time>
        </div>
        <div class="mt-10 space-y-6 text-base text-body">
          <p>前の晩に着る服を決めておくと、朝は着替えるだけで済みます。持ち物も玄関にまとめておけば、探す時間がなくなります。</p>
          <p>最初の1週間は、できた日だけ手帳に印を付けます。印が増えていくのが見えるので、無理なく続けられます。</p>
        </div>
      </article>
    </div>
  </main>
</div>
```

### ルール

- この見本のヘッダーは、外枠に揃える形。画面いっぱいに広げる形のサイトでは、記事ページもその形に揃える。
- 一覧ページでは、`<article>` の位置に一覧を置き、外枠の幅をそのまま使う。ヘッダーと一覧の左右の端が、記事ページと同じ位置になる。
- タイトルの下端から著者欄の上端までは、狭い画面で8px、`sm:` 以上で12px空ける。`mt-2 sm:mt-3`。
- 長いURLや英単語で横にはみ出さないよう、`<article>` に `break-words` を付ける。

---

## 禁止パターン

> `foundations/prohibited.md`「スペーシング・レイアウト」参照
