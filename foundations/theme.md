# Theme Configuration

> プロジェクトごとのカスタマイズはこのファイルで完結する。
> プロジェクト側に `design-system/foundations/theme.md` がある場合はそちらの値で上書きされる。

---

## Brand

- Primary color: `#2B70EF`
- Brand name: （プロジェクトで設定）

## Primary Palette

```css
--color-primary-50:  #f0f5ff;
--color-primary-100: #dde8ff;
--color-primary-200: #c0d4ff;
--color-primary-300: #95b6ff;
--color-primary-400: #6492ff;
--color-primary-500: #2b70ef;   /* ★ CTA・ボタン・アクティブ状態（hover は 700） */
--color-primary-600: #2250df;
--color-primary-700: #1a40b5;
--color-primary-800: #13318d;
--color-primary-900: #0e266a;
--color-primary-950: #07194e;
```

主色と白の組み合わせは、通常文字のコントラスト基準をわずかに下回る。基準を満たす色とブランド上の例外は [DESIGN.md の「コントラストの既知境界」](../DESIGN.md) を参照する。

ダークモードでの使い分け:

| 用途 | Light | Dark | 理由 |
|------|-------|------|------|
| CTAボタン背景 | primary-500 | primary-500 | 暗い背景での視認性確保 |
| テキストリンク | primary-500 | primary-400 | 暗いsurface上でのコントラスト比確保 |
| Subtle背景 | primary-50 | primary-500/12% | 透過で暗い背景に馴染ませる |
| フォーカスリング | primary-500/50 | primary-400/50 | 同上 |

## Font Stack

```
font-sans: "Inter", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif
font-mono: "JetBrains Mono", "SF Mono", monospace
```

## Icon Library

デュアルソース構成。Charcoal をプライマリとし、SaaS 向けの不足分を Lucide で補完する。

### プライマリ: Charcoal Icons 2.0

- Source: **Charcoal Icons 2.0**（pixiv design system）
- Format: SVGファイル（`assets/icons/{Name}.svg`）全207個
- Size: 24px統一（表示サイズはTailwindクラスで制御）
- Naming: PascalCase（例: `ArrowDown`, `OpenInNew`）
- Color: `fill="currentColor"` でテーマカラーを継承

### セカンダリ: Lucide Icons（補完用）

- Source: **Lucide Icons**（Charcoal に存在しないアイコンのみ）
- Format: SVGファイル（`assets/icons/lucide/{name}.svg`）15個
- Size: 24px viewBox（表示サイズはTailwindクラスで制御）
- Naming: kebab-case（例: `bar-chart-2`, `trending-up`）
- Color: `stroke="currentColor"` + `fill="none"` でテーマカラーを継承
- 対象: Analytics（bar-chart-2, trending-up/down, activity）、Time（clock）、Security（shield, key）、Infrastructure（cloud, database, server）、Files（folder）、Payment（credit-card）、Device（monitor）、International（globe）、Communication（phone）

> **ルール**: 同じ概念のアイコンが Charcoal にある場合は必ず Charcoal を使う。Lucide は Charcoal に明確に存在しないアイコンのみ許可。

- 詳細: `foundations/icons.md` を参照

## Tech Stack

- CSS: Tailwind CSS 4
- Component: （プロジェクトで設定 — Stimulus / React / Vue / etc.）
- Template: HTML（プロジェクトで設定 — HTML / ERB / JSX / etc.）

## Locale

- Language: ja（日本語）
- ラベル例: 保存する、キャンセル、削除する、閉じる、戻る、次へ
- 日付形式: YYYY-MM-DD
- 通貨形式: ¥1,000

## CSS変数の定義

Tailwind CSS 4 では、エントリ CSS で `tailwindcss` の後にテーマを読み込む。すでに製品のテーマがある場合はそれを優先する。

公開済みの `melta-ds-mcp@1.10.0` にはテーマ CSS が含まれない。main の見本を試すときは [web/theme.css](../web/theme.css) をエントリ CSS と同じ場所に `melta-theme.css` として保存する。

```css
@import "tailwindcss";
@import "./melta-theme.css";

/* プロジェクト固有の上書きは、テーマの後ろに書く */
@theme {
  --font-sans: "Noto Sans JP", sans-serif;
}
```

導入したパッケージが `./theme.css` を公開している場合は、2 行目を `@import "melta-ds-mcp/theme.css";` に替えればローカルのコピーは不要。以下はこのリポジトリで生成したテーマの全文。

<!-- BEGIN:tailwind4-theme (npm run design:theme で再生成) -->
```css
/*
 * melta UI — Tailwind CSS 4 用のテーマ
 *
 * design/contracts/tokens.json と、Tailwind CSS 3 の標準色の値から生成している。
 * 直接編集しない（npm run design:theme で再生成）。
 *
 * エントリ CSS で tailwindcss の後に読み込む:
 *   @import "tailwindcss";
 *   @import "melta-ds-mcp/theme.css";
 */

@theme {
  /* ブランドカラーと本文色 */
  --color-primary-50: #f0f5ff;
  --color-primary-100: #dde8ff;
  --color-primary-200: #c0d4ff;
  --color-primary-300: #95b6ff;
  --color-primary-400: #6492ff;
  --color-primary-500: #2b70ef;
  --color-primary-600: #2250df;
  --color-primary-700: #1a40b5;
  --color-primary-800: #13318d;
  --color-primary-900: #0e266a;
  --color-primary-950: #07194e;
  --color-body: #3d4b5f;

  /* melta の契約と文書が使う Tailwind の標準色（6 色相）。
     Tailwind CSS 4 の既定は Tailwind CSS 3 と値が違うので、3 の値で固定する */
  --color-amber-50: #fffbeb;
  --color-amber-100: #fef3c7;
  --color-amber-200: #fde68a;
  --color-amber-300: #fcd34d;
  --color-amber-400: #fbbf24;
  --color-amber-500: #f59e0b;
  --color-amber-600: #d97706;
  --color-amber-700: #b45309;
  --color-amber-800: #92400e;
  --color-amber-900: #78350f;
  --color-amber-950: #451a03;
  --color-blue-50: #eff6ff;
  --color-blue-100: #dbeafe;
  --color-blue-200: #bfdbfe;
  --color-blue-300: #93c5fd;
  --color-blue-400: #60a5fa;
  --color-blue-500: #3b82f6;
  --color-blue-600: #2563eb;
  --color-blue-700: #1d4ed8;
  --color-blue-800: #1e40af;
  --color-blue-900: #1e3a8a;
  --color-blue-950: #172554;
  --color-emerald-50: #ecfdf5;
  --color-emerald-100: #d1fae5;
  --color-emerald-200: #a7f3d0;
  --color-emerald-300: #6ee7b7;
  --color-emerald-400: #34d399;
  --color-emerald-500: #10b981;
  --color-emerald-600: #059669;
  --color-emerald-700: #047857;
  --color-emerald-800: #065f46;
  --color-emerald-900: #064e3b;
  --color-emerald-950: #022c22;
  --color-gray-50: #f9fafb;
  --color-gray-100: #f3f4f6;
  --color-gray-200: #e5e7eb;
  --color-gray-300: #d1d5db;
  --color-gray-400: #9ca3af;
  --color-gray-500: #6b7280;
  --color-gray-600: #4b5563;
  --color-gray-700: #374151;
  --color-gray-800: #1f2937;
  --color-gray-900: #111827;
  --color-gray-950: #030712;
  --color-red-50: #fef2f2;
  --color-red-100: #fee2e2;
  --color-red-200: #fecaca;
  --color-red-300: #fca5a5;
  --color-red-400: #f87171;
  --color-red-500: #ef4444;
  --color-red-600: #dc2626;
  --color-red-700: #b91c1c;
  --color-red-800: #991b1b;
  --color-red-900: #7f1d1d;
  --color-red-950: #450a0a;
  --color-slate-50: #f8fafc;
  --color-slate-100: #f1f5f9;
  --color-slate-200: #e2e8f0;
  --color-slate-300: #cbd5e1;
  --color-slate-400: #94a3b8;
  --color-slate-500: #64748b;
  --color-slate-600: #475569;
  --color-slate-700: #334155;
  --color-slate-800: #1e293b;
  --color-slate-900: #0f172a;
  --color-slate-950: #020617;

  /* ワイヤーフレーム用の色 */
  --color-wf-bg: #FFFFFF;
  --color-wf-surface: #F5F5F5;
  --color-wf-border: #E0E0E0;
  --color-wf-text: #333333;
  --color-wf-text-sub: #888888;
  --color-wf-accent: #666666;

  /* 書体 */
  --font-sans: "Inter", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif;
  --font-mono: "JetBrains Mono", "SF Mono", monospace;

  /* 文字サイズと行間（8 段すべて Tailwind の既定と違う） */
  --text-xxs: 0.625rem;
  --text-xxs--line-height: 1.4;
  --text-xs: 0.8125rem;
  --text-xs--line-height: 1.4;
  --text-sm: 0.9375rem;
  --text-sm--line-height: 1.7;
  --text-base: 1.125rem;
  --text-base--line-height: 2.0;
  --text-lg: 1.25rem;
  --text-lg--line-height: 1.5;
  --text-xl: 1.375rem;
  --text-xl--line-height: 1.4;
  --text-2xl: 1.625rem;
  --text-2xl--line-height: 1.4;
  --text-3xl: 2rem;
  --text-3xl--line-height: 1.4;

  /* 影。Tailwind CSS 4 は名前が 1 段ずれていて、既定の shadow-sm は
     Tailwind CSS 3 の shadow にあたる濃い影になる。
     shadow-md と shadow-xl は 3 と 4 で同じなので、ここには置かない */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
}

/*
 * 本文の字間と、見出しの行間・字間。base 層に置くので、text-lg などの utility が勝つ。
 *
 * 本文の行間は置いていない。Tailwind CSS 3 の CDN テンプレートにある
 * body の line-height: 2.0 は、後から入る Preflight の指定に負けて効いていない
 * （class の無い文字は行間 1.5 で描かれている）。行間 2.0 は text-base が持つ。
 */
@layer base {
  body {
    letter-spacing: 0.02em;
  }

  h1, h2, h3, h4, h5, h6 {
    line-height: 1.4;
    letter-spacing: 0.01em;
  }

  /* Tailwind CSS 4 の Preflight は、ボタンのカーソルを矢印に戻した（3 は pointer）。
     melta の見本は pointer を前提に書かれている。cursor-* の utility が勝つ */
  button:not(:disabled),
  [role="button"]:not(:disabled) {
    cursor: pointer;
  }
}

/*
 * Tailwind CSS 4 の outline-none は outline を消す（Tailwind CSS 3 は透明な
 * outline を残す）。強制カラーモードでは ring（box-shadow）が描かれないので、
 * focus:outline-none + focus:ring-2 の要素からフォーカスの印が無くなる。
 * outline-none を使う要素に限り、強制カラーのときだけ outline を戻す。
 *
 * 太さと位置は base 層に置く。outline-2 や -outline-offset-2 を書いた要素では
 * その指定が勝つ。ring-inset の要素は、内側に描く。
 */
@layer base {
  @media (forced-colors: active) {
    [class*="outline-none"]:focus-visible {
      outline-width: 2px;
      outline-offset: 2px;
    }

    [class*="outline-none"][class*="ring-inset"]:focus-visible {
      outline-offset: -2px;
    }
  }
}

/*
 * utilities 層の outline-style: none に勝たせるため、これだけレイヤーの外に置く。
 * outline-dashed などで線種を書いた要素も、強制カラーでは実線になる
 * （太さと位置は書いた値のまま）。
 */
@media (forced-colors: active) {
  [class*="outline-none"]:focus-visible {
    outline-style: solid;
  }
}
```
<!-- END:tailwind4-theme -->

上のブロックは生成物で、直接編集しない。値を変えるときは、次の元を直して `npm run design:theme` を実行する。

- ブランドカラー・本文色・ワイヤーフレーム用の色・書体・文字サイズ・`shadow-sm`・字間と見出しの行間: `design/contracts/tokens.json`
- 標準色の 6 色相: `scripts/design/export-tailwind4-theme.ts` の `TAILWIND3_COLORS`（Tailwind CSS 3.4 の値）

利用先だけで値を変えるときは、テーマの後ろに自分の `@theme` を書く。

このテーマの目標は、`DESIGN.md` の CDN テンプレート（Tailwind CSS 3）で描いた見本と同じ見た目を、Tailwind CSS 4 で出すこと。

- **入っているもの**
  - CDN テンプレートの設定にあたるもの: ブランドカラー、本文色、ワイヤーフレーム用の色、書体、文字サイズと行間の 8 段、本文の字間、見出しの行間・字間
  - Tailwind CSS 4 で値や既定が変わったものを、見本に合わせる指定: 標準色（slate / gray / red / amber / emerald / blue の 6 色相を Tailwind CSS 3 の値に固定）、`shadow-sm`、ボタンのカーソル、強制カラーモードでのフォーカス表示
- **入っていないもの**　角丸・余白・太さ・動き・`shadow-md`・`shadow-xl`。Tailwind CSS 4 の既定が見本と同じなので、足すものがない
- **入れていないもの**
  - 本文の行間（`body` の `line-height: 2.0`）。CDN テンプレートには書いてあるが、後から入る Preflight に負けて効いていない。本文には `text-base`（行間 2.0）を付ける
  - セマンティック変数（`--bg-surface` など）とダークモード。使う場合は次の節を足す。入れると、Card の部分テーマは、フォールバックの代わりにここで定義した色を使う。明暗は、その領域の `color-scheme` に合う

class を書かなかったときの既定値は、Tailwind CSS 3 と 4 で違うものがある。テーマでは揃えていないので、class で書く。

| 書かなかったもの | Tailwind CSS 3 | Tailwind CSS 4 |
|---|---|---|
| `border` の色 | gray-200 | 文字色 |
| `placeholder` の色 | gray-400 | 文字色の 50% |
| 入力欄（`input` / `textarea` / `select`）の背景 | 白 | 透明 |
| 無効な（`disabled`）フォーム部品の不透明度 | ブラウザの既定（Chrome の `select` は 0.7） | 1 |

強制カラーモードでは、`outline-none` を使う要素のフォーカスの印を実線の outline で出す。太さと位置は、class で書いた値がそのまま使われる。`outline-dashed` などで書いた線種は、実線になる。

Tailwind CSS 3 の CDN で作るプロトタイプは、`DESIGN.md` の Quick Reference にある `tailwind.config` を使う。

### セマンティック変数とダークモード（使う場合だけ）

ダークモードに対応させるときは、テーマの後ろに以下を足す:

```css
@theme {
  /* セマンティック変数を、bg-bg-surface のような class でも使えるようにする */
  --color-bg-page:        var(--bg-page);
  --color-bg-surface:     var(--bg-surface);
  --color-text-heading:   var(--text-heading);
  --color-text-default:   var(--text-default);
  --color-text-muted:     var(--text-muted);
  --color-border-default: var(--border-default);
  /* text-body の色も、画面の明暗に合わせる */
  --color-body:           var(--text-default);
}

/* 明暗の切り替え。属性が無ければ OS の設定に合わせる */
:root { color-scheme: light dark; }
html[data-theme="light"] { color-scheme: light; }
html[data-theme="dark"]  { color-scheme: dark; }

/* light-dark(明るい画面の色, 暗い画面の色) */
:root {
  --bg-page:        light-dark(#f9fafb, #161718);
  --bg-page-alt:    light-dark(#f3f4f6, #232525);
  --bg-surface:     light-dark(#ffffff, #1b1c1d);
  --bg-surface-alt: light-dark(#f9fafb, #161718);
  --text-heading:   light-dark(#0f172a, #eeeeee);
  --text-default:   light-dark(#3d4b5f, #eeeeee);
  --text-muted:     light-dark(#64748b, #a3a3a3);
  --text-accent:    light-dark(#2b70ef, #6492ff);
  --text-on-accent: light-dark(#ffffff, #ffffff);
  --border-default: light-dark(#e2e8f0, #373839);
  --border-strong:  light-dark(#cbd5e1, #777777);
  --input-bg:       light-dark(#ffffff, #161718);
  --input-border:   light-dark(#cbd5e1, #777777);
}

/* dark: の class も、同じ切り替えに合わせる */
@custom-variant dark {
  &:where(html[data-theme="dark"], html[data-theme="dark"] *) { @slot; }
  @media (prefers-color-scheme: dark) {
    &:where(html:not([data-theme="light"]), html:not([data-theme="light"]) *) { @slot; }
  }
}
```

| `<html>` の `data-theme` | 画面の明暗 |
|---|---|
| 書かない | OS の設定に合わせる |
| `light` | 明るい画面に固定する |
| `dark` | 暗い画面に固定する |

色の class は、`foundations/color.md` の「Light クラス」に、「Dark クラス」を `dark:` で足す:

```html
<section class="bg-white dark:bg-[var(--bg-surface)] border border-slate-200 dark:border-[var(--border-default)] rounded-xl p-6">
  <h2 class="text-xl font-semibold text-slate-900 dark:text-[var(--text-heading)]">今月の集計</h2>
  <p class="mt-2 text-base text-body">先月より 12 件増えました。</p>
  <a href="/reports" class="mt-4 inline-flex min-h-11 items-center underline text-primary-500 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300">集計を見る</a>
</section>
```

`text-body` は、上の CSS で明暗の両方に合うので、`dark:` を足さなくてよい。

気をつけること:

- 部品の見本（`components/*.md`）は、明るい画面の色で書いてある。同じように `dark:` の class を足す。足し忘れたところは、暗い画面でも明るい色のまま残る
- 白い面（`bg-white`）を残すと、明るくなった文字が載って読めなくなる。`text-body` の文字と、親にも色の指定が無い文字は、`dark:` を足さなくても明るくなる
- `dark:` が見るのは、`<html>` の `data-theme` と OS の設定だけ。画面の一部だけを暗くする領域（`color-scheme: dark` を付けた要素）の中では、`dark:` を使わず、`bg-[var(--bg-surface)]` のように変数を直接書く

---

## Semantic Colors

セマンティックカラーマッピング。CSS変数として `@theme` に定義し、ダークモードで値を切り替える。

> 全トークン詳細（Background / Surface / Text / Border / Focus / Input / Shadow）: `foundations/color.md` 参照

## Elevation (Shadow)

| トークン | Tailwind | 用途 |
|---------|----------|------|
| elevation-none | `shadow-none` | フラット、disabled |
| elevation-sm | `shadow-sm` | カード、トースト |
| elevation-md | `shadow-md` | カード hover、ドロップダウン |
| elevation-overlay | `shadow-xl` | モーダル |

> 詳細: `foundations/elevation.md`

## Border Radius

| トークン | Tailwind | 用途 |
|---------|----------|------|
| radius-sm | `rounded` | チェックボックス |
| radius-md | `rounded-lg` | ボタン、入力欄、トースト |
| radius-lg | `rounded-xl` | カード、モーダル |
| radius-full | `rounded-full` | バッジ、トグル |

> 詳細: `foundations/radius.md`

## Motion

| トークン | 値 | 用途 |
|---------|-----|------|
| duration-fast | 150ms | ボタン hover 等 |
| duration-normal | 200ms | フェード |
| duration-slow | 300ms | トースト、複合 |

> 詳細: `foundations/motion.md`

## Z-index

| トークン | Tailwind | 用途 |
|---------|----------|------|
| z-base | `z-0` | コンテンツ |
| z-dropdown | `z-20` | ドロップダウン |
| z-sticky | `z-30` | sticky ヘッダー |
| z-overlay | `z-40` | モーダル背景 |
| z-modal | `z-50` | モーダル本体、トースト |

> 詳細: `foundations/z-index.md`
