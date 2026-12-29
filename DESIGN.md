---
# Generated from design/contracts/tokens.json by scripts/design/export-designmd.ts — do not edit by hand.
# Format: Google DESIGN.md spec (github.com/google-labs-code/design.md). SSOT remains design/contracts/.
version: alpha
name: melta UI
description: 声を張らずに伝わる UI — Quiet Precision / Breathable / Flat & Layered / Subtle Warmth
colors:
  primary: "#2b70ef"
  primary-50: "#f0f5ff"
  primary-100: "#dde8ff"
  primary-200: "#c0d4ff"
  primary-300: "#95b6ff"
  primary-400: "#6492ff"
  primary-500: "#2b70ef"
  primary-600: "#2250df"
  primary-700: "#1a40b5"
  primary-800: "#13318d"
  primary-900: "#0e266a"
  primary-950: "#07194e"
  body: "#3d4b5f"
  neutral: "#f9fafb"
  success: "#059669"
  warning: "#d97706"
  danger: "#dc2626"
typography:
  h1:
    fontFamily: Inter
    fontSize: 2rem
    lineHeight: 1.4
    letterSpacing: 0.01em
  h2:
    fontFamily: Inter
    fontSize: 1.625rem
    lineHeight: 1.4
    letterSpacing: 0.01em
  h3:
    fontFamily: Inter
    fontSize: 1.375rem
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 1.25rem
    lineHeight: 1.5
    letterSpacing: 0.02em
  body:
    fontFamily: Inter
    fontSize: 1.125rem
    lineHeight: 2.0
    letterSpacing: 0.02em
  body-sm:
    fontFamily: Inter
    fontSize: 0.9375rem
    lineHeight: 1.7
    letterSpacing: 0.02em
  caption:
    fontFamily: Inter
    fontSize: 0.8125rem
    lineHeight: 1.4
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  md: 0.5rem
  lg: 0.75rem
  full: 9999px
spacing:
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 20px
  "6": 24px
  "8": 32px
  "10": 40px
  "12": 48px
  "14": 56px
  "16": 64px
components:
  accordion-single:
    rounded: "{rounded.md}"
  accordion-multiple:
    rounded: "{rounded.md}"
  alert-info:
    backgroundColor: "{colors.primary-50}"
    textColor: "{colors.primary-800}"
    rounded: "{rounded.md}"
    padding: 16px
  alert-success:
    backgroundColor: "#ecfdf5"
    textColor: "#065f46"
    rounded: "{rounded.md}"
    padding: 16px
  alert-warning:
    backgroundColor: "#fffbeb"
    textColor: "#92400e"
    rounded: "{rounded.md}"
    padding: 16px
  alert-error:
    backgroundColor: "#fef2f2"
    textColor: "#991b1b"
    rounded: "{rounded.md}"
    padding: 16px
  avatar-image:
    height: 40px
    rounded: "{rounded.full}"
  avatar-initials:
    height: 40px
    rounded: "{rounded.full}"
    backgroundColor: "{colors.primary-50}"
    textColor: "{colors.primary-600}"
  badge-neutral:
    rounded: "{rounded.full}"
    backgroundColor: "#f1f5f9"
    textColor: "#334155"
  badge-success:
    rounded: "{rounded.full}"
    backgroundColor: "#ecfdf5"
    textColor: "#047857"
  badge-warning:
    rounded: "{rounded.full}"
    backgroundColor: "#fffbeb"
    textColor: "#b45309"
  badge-danger:
    rounded: "{rounded.full}"
    backgroundColor: "#fef2f2"
    textColor: "#b91c1c"
  badge-accent:
    rounded: "{rounded.full}"
    backgroundColor: "{colors.primary-50}"
    textColor: "{colors.primary-700}"
  button-contained:
    height: 40px
    backgroundColor: "{colors.primary-500}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
  button-contained-hover:
    backgroundColor: "{colors.primary-700}"
  button-outlined:
    height: 40px
    backgroundColor: "#ffffff"
    textColor: "#334155"
    rounded: "{rounded.md}"
  button-outlined-hover:
    backgroundColor: "{colors.neutral}"
  button-brand-outline:
    height: 40px
    textColor: "{colors.primary-500}"
    backgroundColor: "#ffffff"
    rounded: "{rounded.md}"
  button-brand-outline-hover:
    backgroundColor: "{colors.primary-50}"
    textColor: "{colors.primary-600}"
  button-neutral:
    height: 40px
    backgroundColor: "#f1f5f9"
    textColor: "#334155"
    rounded: "{rounded.md}"
  button-neutral-hover:
    backgroundColor: "#e2e8f0"
  button-lighted:
    height: 40px
    backgroundColor: "{colors.primary-50}"
    textColor: "{colors.primary-600}"
    rounded: "{rounded.md}"
  button-lighted-hover:
    backgroundColor: "{colors.primary-100}"
  button-danger:
    height: 40px
    backgroundColor: "{colors.danger}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
  button-danger-hover:
    backgroundColor: "#b91c1c"
  button-subtle:
    height: 40px
    textColor: "{colors.body}"
    rounded: "{rounded.md}"
  button-subtle-hover:
    backgroundColor: "{colors.neutral}"
    textColor: "#334155"
  card-basic:
    backgroundColor: "#ffffff"
    textColor: "#334155"
    rounded: "{rounded.lg}"
    padding: 24px
  card-media:
    backgroundColor: "#ffffff"
    textColor: "#334155"
    rounded: "{rounded.lg}"
  card-action:
    backgroundColor: "#ffffff"
    textColor: "#334155"
    rounded: "{rounded.lg}"
    padding: 24px
  card-link:
    backgroundColor: "#ffffff"
    textColor: "#334155"
    rounded: "{rounded.lg}"
    padding: 24px
  checkbox-default:
    height: 16px
  checkbox-disabled:
    height: 16px
  checkbox-indeterminate:
    height: 16px
  copy-button-outlined:
    backgroundColor: "#ffffff"
  datepicker-trigger:
    rounded: "{rounded.md}"
    backgroundColor: "#ffffff"
  datepicker-calendar:
    backgroundColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: 16px
  datepicker-day-cell:
    height: 40px
    rounded: "{rounded.md}"
  dropdown-basic:
    backgroundColor: "#ffffff"
    rounded: "{rounded.md}"
  dropdown-with-icons:
    backgroundColor: "#ffffff"
    rounded: "{rounded.md}"
  dropdown-with-separator:
    backgroundColor: "#ffffff"
    rounded: "{rounded.md}"
  list-link:
    textColor: "{colors.body}"
  list-link-hover:
    backgroundColor: "{colors.neutral}"
  list-information:
    textColor: "{colors.body}"
  list-action:
    textColor: "{colors.body}"
  list-action-hover:
    backgroundColor: "{colors.neutral}"
  pagination-active:
    height: 40px
    textColor: "#ffffff"
    backgroundColor: "{colors.primary-500}"
    rounded: "{rounded.md}"
  pagination-inactive:
    height: 40px
    textColor: "#334155"
    backgroundColor: "#ffffff"
    rounded: "{rounded.md}"
  pagination-inactive-hover:
    backgroundColor: "{colors.neutral}"
  pagination-disabled:
    height: 40px
    textColor: "#cbd5e1"
  progress-primary:
    backgroundColor: "#e2e8f0"
    rounded: "{rounded.full}"
    height: 8px
  progress-success:
    backgroundColor: "#e2e8f0"
    rounded: "{rounded.full}"
    height: 8px
  progress-indeterminate:
    backgroundColor: "#e2e8f0"
    rounded: "{rounded.full}"
    height: 8px
  select-default:
    backgroundColor: "#ffffff"
    textColor: "#0f172a"
    rounded: "{rounded.md}"
  select-error:
    backgroundColor: "#ffffff"
    textColor: "#0f172a"
    rounded: "{rounded.md}"
  select-disabled:
    rounded: "{rounded.md}"
    backgroundColor: "#f8fafc"
    textColor: "#94a3b8"
  sidebar-standard:
    backgroundColor: "#ffffff"
  sidebar-compact:
    backgroundColor: "#ffffff"
  sidebar-drawer:
    backgroundColor: "#ffffff"
  skeleton-text:
    backgroundColor: "#e2e8f0"
    rounded: 6px
    height: 16px
  skeleton-card:
    backgroundColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: 24px
  skeleton-circle:
    backgroundColor: "#e2e8f0"
    rounded: "{rounded.full}"
    height: 40px
  tabs-underline-active:
    textColor: "{colors.primary-500}"
  tabs-underline-inactive:
    textColor: "#64748b"
  tabs-underline-inactive-hover:
    textColor: "#334155"
  tabs-bar-active:
    textColor: "#0f172a"
  tabs-bar-active-hover:
    backgroundColor: "#f1f5f9"
  tabs-bar-inactive:
    textColor: "#64748b"
  tabs-bar-inactive-hover:
    textColor: "#334155"
    backgroundColor: "#f1f5f9"
  tag-basic:
    rounded: "{rounded.full}"
    backgroundColor: "#f1f5f9"
    textColor: "#334155"
  tag-removable:
    rounded: "{rounded.full}"
    backgroundColor: "#f1f5f9"
    textColor: "#334155"
  tag-filter-chip:
    rounded: "{rounded.full}"
    backgroundColor: "#ffffff"
    textColor: "#334155"
  textfield-default:
    backgroundColor: "#ffffff"
    textColor: "#0f172a"
    rounded: "{rounded.md}"
  textfield-error:
    backgroundColor: "#ffffff"
    textColor: "#0f172a"
    rounded: "{rounded.md}"
  textfield-disabled:
    rounded: "{rounded.md}"
    backgroundColor: "#f8fafc"
    textColor: "#94a3b8"
  textfield-success:
    backgroundColor: "#ffffff"
    textColor: "#0f172a"
    rounded: "{rounded.md}"
  toast-success:
    backgroundColor: "#ecfdf5"
    textColor: "#065f46"
    rounded: "{rounded.md}"
    padding: 16px
  toast-error:
    backgroundColor: "#fef2f2"
    textColor: "#991b1b"
    rounded: "{rounded.md}"
    padding: 16px
  toast-warning:
    backgroundColor: "#fffbeb"
    textColor: "#92400e"
    rounded: "{rounded.md}"
    padding: 16px
  toast-info:
    backgroundColor: "{colors.primary-50}"
    textColor: "{colors.primary-800}"
    rounded: "{rounded.md}"
    padding: 16px
  toggle-off:
    height: 24px
    rounded: "{rounded.full}"
    backgroundColor: "#cbd5e1"
  toggle-on:
    height: 24px
    rounded: "{rounded.full}"
    backgroundColor: "{colors.primary-500}"
  tooltip-top:
    backgroundColor: "#475569"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
  tooltip-bottom:
    backgroundColor: "#475569"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
  tooltip-left:
    backgroundColor: "#475569"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
  tooltip-right:
    backgroundColor: "#475569"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
---

# melta UI — Design Constitution

> AI エージェントが UI を生成するとき、最初に読むファイル。
> 思想・非交渉原則・クイックリファレンス・参照先をこの 1 枚に集約する。

---

## Brand Identity

**"声を張らずに伝わる UI"** — 機能的な黒子であり、たまに微笑む。

| キーワード | 意味 |
|---|---|
| Quiet Precision | 静かだが精密。目立たないところほど丁寧に |
| Breathable | 文字・要素の周囲に空気がある |
| Flat & Layered | Background → Surface → Text の 3 層で奥行き |
| Subtle Warmth | 控えめだが冷たくない。機能性にエモーショナルな温度 |

参考: Linear / Notion / Stripe / Vercel
アンチ: ネオン SaaS、Bootstrap 的テンプレート

---

## Non-Negotiable Principles

1. **Content First** — UI は黒子。コンテンツが主役。文言の推奨は[テキスト](#テキスト)を参照。
2. **WCAG 2.1 AA** — コントラスト 4.5:1 以上。アクセシビリティはデフォルト
3. **Semantic Color** — `bg-primary-500` を使う。`bg-blue-*` は使わない
4. **3-Color Rule** — 1 画面に使う色は 3 色まで（背景・アクセント・テキスト）
5. **4px Grid** — スペーシングは 4 の倍数、8 の倍数推奨
6. **Minimal Elevation** — `shadow-sm` 〜 `shadow-md`。`shadow-lg` 以上はオーバーレイ限定
7. **No AI-ish Decoration** — カード上部/左端のカラーバー禁止。全周ボーダーで構成
8. **Baseline Widely Available** — CSS/HTML 機能は Baseline **Widely available** のみ使用。Newly / Limited（Anchor Positioning・Invoker Commands・popover 等）は fallback を併記しコメントで明示宣言した場合のみ許可（`BASELINE_*` ルールが検知）

> **disabled の規範（2026-07-19）**: `disabled` 属性には `aria-disabled="true"` を併記する（`A11Y_DISABLED_REQUIRES_ARIA` が検知）。タブ順を維持したい文脈（ツールバー・ページネーション等）では native `disabled` を使わず **`aria-disabled` 単独 + JS click ガード（preventDefault）** でフォーカス可能なまま無効を伝えてよい。ただし `aria-disabled` は click / Enter / submit を止めないため JS ガード必須、フォーム送信除外も効かない（送信除外が必要なら native `disabled` を維持する）。

> **コントラストの既知境界（意図宣言, 2026-07-03）**　`primary-500 × 白` は約4.499885:1。小数第2位に丸めると4.50:1だが、通常文字のAA基準（4.5:1）をわずかに下回る。ブランド基準色を優先し、例外として**意図的に維持**する（contained ボタン、brand-outline の文字、pagination の選択中の項目など）。見本とショーケースの axe テストでは `color-contrast` を無効にしている。白との組み合わせで4.5:1以上が必要な場合は `primary-600` を使う。操作できない状態の部品は WCAG 1.4.3 の対象外。

---

## Quick Reference

> この section だけで基本的な UI コード生成が可能。

Non-Negotiable Principles と禁止ルールはすべての利用先で守る。余白などの推奨については、サービスの設計ガイドが画面・項目を明示していればその指定を優先し、それ以外には採用版の推奨を使う。

### HTML テンプレート（Tailwind CDN）

> プロトタイプ = この CDN テンプレ（Tailwind v3 構文）/ プロダクション（Tailwind CSS 4）= `melta-ds-mcp/theme.css` を読み込む。中身と使い方は `foundations/theme.md`。
> 値の SSOT は `design/contracts/tokens.json`（`scripts/ds-config.js` / `ds-theme.css` と同期）。
> **fontSize は 8 段すべて Tailwind デフォルトと異なる**（本文 18px / 行間 2.0 が melta の核。xxs はタブラベル等の最小ラベル専用）。省略すると DS のタイポグラフィが再現されない。

```html
<script src="https://cdn.tailwindcss.com"></script>
<script>
tailwind.config = {
  theme: {
    extend: {
      colors: {
        primary: {
          50:'#f0f5ff',100:'#dde8ff',200:'#c0d4ff',300:'#95b6ff',
          400:'#6492ff',500:'#2b70ef',600:'#2250df',700:'#1a40b5',
          800:'#13318d',900:'#0e266a',950:'#07194e'
        },
        body: '#3d4b5f',
        wf: { bg:'#FFFFFF', surface:'#F5F5F5', border:'#E0E0E0', text:'#333333', 'text-sub':'#888888', accent:'#666666' }
      },
      fontFamily: {
        sans: ['Inter','Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','sans-serif'],
        mono: ['JetBrains Mono','SF Mono','monospace']
      },
      fontSize: {
        xxs: ['0.625rem', { lineHeight: '1.4' }],
        xs: ['0.8125rem', { lineHeight: '1.4' }],
        sm: ['0.9375rem', { lineHeight: '1.7' }],
        base: ['1.125rem', { lineHeight: '2.0' }],
        lg: ['1.25rem', { lineHeight: '1.5' }],
        xl: ['1.375rem', { lineHeight: '1.4' }],
        '2xl': ['1.625rem', { lineHeight: '1.4' }],
        '3xl': ['2rem', { lineHeight: '1.4' }]
      }
    }
  }
}
</script>
<style>
  body { line-height: 2.0; letter-spacing: 0.02em; }
  h1, h2, h3, h4, h5, h6 { line-height: 1.4; letter-spacing: 0.01em; }
  .text-body { color: #3d4b5f; } /* colors.body と同値（旧テンプレ互換） */
</style>
```

### レイアウト

```
ページ全体         : bg-gray-50 min-h-screen
外枠               : max-w-[70rem] mx-auto（1120px。一覧、2列の画面の左右の端）
読む列・入力欄     : max-w-[40rem]（640px。記事、規約、会話、入力欄。本文18pxで全角約35字）
操作する列         : max-w-[24rem]（384px。予約、購入など、本文の横で操作する列）
2列の間隔          : gap-24（96px。読む列と操作する列の間）
左右の余白         : px-4 md:px-6 lg:px-8（外枠の外側の要素に付ける）
サイドバー＋メイン : flex h-screen（ボーダー分離、gap不要）
サイドバーの出し方 : lg 以上は固定表示、lg 未満はヘッダーのメニューボタンから Drawer を開く（閉じている間は Drawer、開いている間は背面を inert。見本は components/sidebar.md §6-3・§6-4）
メインの中身       : max-w-5xl mx-auto px-6 py-8（フォーム・設定は max-w-2xl、ダッシュボード・表は max-w-7xl、画面いっぱいの管理画面は max-w-none。この幅は左右の余白を含む）
セクション間隔     : mt-10 〜 mt-14
仕切り線           : border-t border-slate-200
```

ページの幅は、次の決まりで組む。

- 外枠は1サイト内で揃える。中身は、その内側で画面の目的に合わせて割る。
- 文章を読ませる列は、1行40字以内に収める。
- 地図や管理画面のように画面いっぱいを使うものは、外枠の対象外とする。

外枠と中の列の幅は、左右の余白を含まない。上限と余白を同じ要素に付けると、余白の分だけ中身が狭くなる。読む列と操作する列をこの幅で並べるには、左右の余白を除いて70rem（1120px）要る。両方の列を無理なく並べられない画面では、1列に積む。ヘッダーは、外枠に揃える形と画面いっぱいに広げる形のどちらでもよい。1サイト内でどちらかに揃える。サイドバー付きのアプリ画面は外枠の対象外にあたり、「メインの中身」の幅を使う。

セクション見出しと直下の短い補足文は `grid gap-2` にまとめ、縦の間隔は8pxを標準とする。設定画面やカードではスマホもPCも8pxが目安。ページ冒頭を独立した導入部として扱い、大きなタイトルにページ全体のリード文を添える場合は、`gap-3` の12pxも選べる。見出しだけで伝わるなら補足文を省く。標準的なセクションでは、続く一覧・フォーム・操作欄を見出しグループの外に置き、`mt-6` で24px空ける。

### テキスト

- 情報のまとまりと優先順位は、配置・余白・文字の強弱で伝える。見出しや操作名で分かることを、補助ラベルや説明文で繰り返さない。入力欄のラベルや入力条件、アイコンボタンのアクセシブルな名前、エラーの説明は残す。
- UIを生成するとき、前置きや機能紹介を埋め草として足さない。文末の括弧で同じ意味を言い直さない。「下書きを保存（あとで編集できます）」なら、操作名は「下書きを保存」で十分。料金や取り消し条件など、判断に必要な情報は本文に短く書く。

```
見出し             : text-3xl font-bold text-slate-900（32px）
本文               : text-base text-body（18px, line-height 2.0。leading-* で上書きしない）
フォーム制御ラベル : 包含 <div> に leading-normal（body の lh 2.0 リセット）
空状態メッセージ   : text-base text-slate-500 text-center py-16
フォントスタック   : Inter, Hiragino Sans, Hiragino Kaku Gothic ProN, Noto Sans JP, sans-serif
```

### コンポーネント

```
カード             : bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm
カードグリッド     : grid grid-cols-2 md:grid-cols-3 gap-6
CTAボタン（M）     : inline-flex items-center justify-center gap-2 h-10 px-4 text-[1rem] font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 cursor-pointer relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2
CTAボタン（L）     : inline-flex items-center justify-center gap-2 h-12 px-6 text-[1rem] font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 cursor-pointer
CTAボタン（S）     : inline-flex items-center justify-center gap-1.5 h-8 px-3 text-[0.875rem] font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 cursor-pointer relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2
サブボタン         : inline-flex items-center justify-center gap-2 h-10 px-4 text-[1rem] font-medium bg-white text-slate-700 border border-slate-200 rounded-lg hover:bg-gray-50 cursor-pointer relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2
Icon+Textボタン    : inline-flex items-center justify-center gap-2 h-10 pl-3 pr-4 text-[1rem] font-medium relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2（アイコン側を狭く）
アイコンボタン（M）: w-10 h-10 inline-flex items-center justify-center cursor-pointer + aria-label（icon w-5 h-5）
アイコンボタン（S）: w-8 h-8 inline-flex items-center justify-center cursor-pointer + aria-label（icon w-4 h-4）
アイコンボタン（L）: w-12 h-12 inline-flex items-center justify-center cursor-pointer + aria-label（icon w-5 h-5）
入力欄             : w-full px-3 py-2 text-base bg-white text-slate-900 placeholder:text-slate-500 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/50 caret-primary-500
セレクト           : appearance-none pl-3 pr-10 bg-white text-slate-900 + relative wrapper + SVG chevron（absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4）← ネイティブ矢印は使用禁止
横並びフォーム     : flex flex-wrap items-end gap-4 + 各 div.leading-normal > label + 要素 h-11
その場で反映する選択 : ON/OFFはToggle、3つ以上から1つはRadio。送信して確定するならCheckboxとRadio
バッジ             : bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-xs font-medium
タグ（削除可能）   : inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium + ×ボタン
Alert（Info）      : flex items-start gap-3 p-4 bg-primary-50 border border-primary-200 text-primary-800 rounded-lg
テーブル外枠       : bg-white rounded-xl border border-slate-200 overflow-hidden
テーブルヘッダ     : <th scope="col"> text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider
テーブルデータ行   : hover:bg-gray-50 transition-colors
```

独自テーマとnpmの導入例は[Web Card の配色](#web-card-の配色)を参照する。

その場で反映するRadioは、結果がその場で見えてすぐ戻せるものに限る。選んだだけで、ページの移動、フォームの送信、グループの外へのフォーカス移動をしない。中身のパネルの切り替えはタブ、選択肢が多いときはセレクトで作る。

### ナビゲーション

```
サイドバー（標準） : w-64 bg-white border-r border-slate-200 flex-shrink-0 flex flex-col h-screen
ナビ（Active）     : flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-primary-600 bg-primary-50 rounded-lg + aria-current="page"
ナビ（Default）    : flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-body hover:bg-gray-50 rounded-lg transition-colors
タブ（Active）     : text-sm font-semibold text-primary-500 border-b-2 border-primary-500
パンくず           : text-sm + text-slate-500 hover:text-slate-700 / 現在ページ text-slate-900 font-medium
```

### アイコン

```
Charcoal           : w-5 h-5 fill="currentColor" text-body ← assets/icons/{Name}.svg（207個）
Lucide             : w-5 h-5 stroke="currentColor" fill="none" ← assets/icons/lucide/{name}.svg（15個）
小サイズ           : w-4 h-4
```

### ワイヤーフレーム（低忠実度プロトタイプ用）

```
背景               : bg-wf-bg (#FFFFFF)
サーフェス         : bg-wf-surface (#F5F5F5)
ボーダー           : border-wf-border (#E0E0E0)
テキスト           : text-wf-text (#333333)
サブテキスト       : text-wf-text-sub (#888888)
アクセント         : text-wf-accent / bg-wf-accent (#666666)
```

### 禁止パターン要約（Top 10）

| 禁止 | 代替 |
|------|------|
| `text-black` | `text-slate-900` |
| `bg-indigo-*` / `bg-blue-*` | `primary-*` |
| `shadow-lg` / `shadow-2xl` | `shadow-sm` 〜 `shadow-md` |
| `rounded-none` on cards | `rounded-xl` |
| `border-t-4` / `border-l-4` カラーバー | `border border-*-200 rounded-lg` 全周 |
| `text-gray-400` for body | `text-body` (#3d4b5f) |
| `font-light` | `font-normal` 以上 |
| `tracking-tight` | `tracking-normal` 以上 |
| `py-0.5` for buttons | `h-8` 以上 |
| `bg-green-*` / `bg-yellow-*` | `bg-emerald-*` / `bg-amber-*` |

> 全ルール（107 件）: `design/contracts/rules.json`（machine-readable）
> 人間向け解説: `foundations/prohibited.md`

---

## Source of Truth 読み順

| # | ファイル | 役割 |
|---|---------|------|
| 1 | `DESIGN.md`（本ファイル） | 憲法 + quick ref |
| 2 | `design/authority.md` | SSOT 宣言 |
| 3 | `design/contracts/tokens.json` | トークン exact value |
| 4 | `design/contracts/rules.json` | 禁止ルール registry |
| 5 | `design/contracts/components/*.contract.json` | コンポーネント仕様 |
| 6 | `foundations/theme.md` | テーマ設定・CSS 変数 |
| 7 | `foundations/design_philosophy.md` | 哲学の詳細 |
| 8 | `components/*.md` / `patterns/*.md` | 人間向けの詳細ガイド |

---

## Agent Prompt Guide

### クイック（単体 UI 生成）

`DESIGN.md` のみ読めば OK。Quick Reference のクラスをそのまま使う。

### 標準（ページ単位）

`DESIGN.md` → `foundations/theme.md` → 関連 `components/*.md` or `*.contract.json`

### フル（新規プロジェクト / DS 変更）

全ファイルを読み順に従って読む。

### MCP

MCP ツール `get_token` / `get_component` / `check_rule` / `check_html` / `get_rules` / `search` を使用。Resource は `melta://tokens` / `melta://components` / `melta://rules`（全99件）/ `melta://rules/auto-detectable`（自動検出サブセット）。

> 生成後は `check_html` に生成コード全体を渡して自己検証する（CI / hook と同一ロジック）。violations が空でも文脈依存の manual ルールは自動検査外（応答の coverage に明記される）。

---

## Web のトークン検査と画面遷移

必要な機能だけを選んで使える。既存の HTML 検査、MCP、フックに設定を追加する必要はない。

### CSS のトークン検査

`melta-ds-mcp` を依存に入れたプロジェクトで、テーマと部品の CSS をまとめて検査する。

```sh
npx melta-lint --css --theme tokens.css --theme theme.css article.css controls.css
```

- 値を定義するファイルだけに `--theme` を付ける。指定したファイル全体で直接値を許可する。
- 部品側では、余白（`margin`、`padding`、`gap`、`border-spacing`）・角丸・カスタムプロパティの px と rem、色の直書き、フォントの直接指定（`font`、`font-size`、`font-weight`、`font-family`）を報告する。文字サイズは `120%` や `1.25em` も直接指定に含む。`width` や `inset` のような寸法と位置は対象にしない。
- 線幅、角丸などの比率、`currentColor`、`transparent`、システム色、`@font-face` の定義は使える。マスクのグラデーションも色を調べるので、不透明な部分は `black` でなく `currentColor` で書く。
- トークンは `font: var(--weight) var(--size)/var(--leading) var(--family)` や `rgba(var(--channels), .5)` のように組み合わせて指定できる。`font` の中では `italic` や行の高さの `1.5` も直接指定に含むので、`font-style` や `line-height` に分けて書く。
- 文字サイズは `calc(var(--size) * 1.25)` のように、トークンへ単位なしの倍率を掛けて計算できる。倍率は変数にしてもよく、`clamp()` の中でも `calc()` を使える。色成分は `calc(var(--lightness) - 10%)` のように、トークンからの増減でも計算できる。
- 相対色は `rgb(from var(--ink) r g b / .5)` のように元の色成分や変数を使う。元の色には `currentColor` とシステム色も使える。`255 0 0` のように成分を直接指定すると違反になる。
- フォントや色成分に部品内の変数を使うときは、別名をたどって値の定義元を検査する。色の式に使う部品内の変数へ数値を書くと、成分か増減の幅かを区別できないため違反になる。`var()` の代替値は、その場所に直接書く値と同じ条件で調べる。
- テーマを含む入力全体から変数の定義（`@property` を含む）を集める。`var()` 内の未定義名は代替値があっても報告する。JS などから供給する名前だけを `--external=--progress` のように個別に指定できる。
- `@import` 先は自動で読み込まない。参照元からの相対パスで解決できるファイルをすべて渡す。パッケージの別名や外部 URL を使う場合は、読み込みを解決した後の CSS を渡す。
- 部品ファイルにはそれぞれ 1 件以上の宣言が要る。`@apply` は宣言に数えない。`@import` などの文だけで構成した読み込み用のファイルは例外だが、全体では部品の宣言が 1 件以上必要。
- 終了コードは合格が 0、違反が 1、ファイル不足・重複・パースエラーなどが 2。`--css` は最初の引数に置く。CI ではマークアップの検査と別に実行する。

```js
import { lintCssTokens } from "melta-ds-mcp/lint-css";

const { passed, violations } = lintCssTokens({
  themes: [{ file: "tokens.css", css: ":root { --space: .75rem }" }],
  components: [{ file: "article.css", css: ".byline { margin-top: var(--space) }" }],
});
```

Node API は入力不備で例外を投げる。各違反にはファイル名、宣言の行と列、プロパティ、種類、該当する値が入る。宣言を調べる静的検査なので、変数の有効範囲、循環参照、定義済みトークンの選び間違いはブラウザで確認する。

### SPA の遷移後にフォーカスを移す

画面の先頭にある見出しに `<h1 class="route-start" id="title" tabindex="-1">記事</h1>` のように指定する。戻るリンクが先にある画面は、短い `nav` に `aria-label` か `aria-labelledby` と `tabindex="-1"` を付ける。本文全体の `main` は対象にしない。要素本来の役割を変える `role` は付けない。

目印には対象の `::before` を使う。装飾で使用中の要素は避け、テーマの余白（例は 0.75rem）を通常時から行頭側に確保する。目印の配置基準は対象自身にする。位置指定のない見出しには `position: relative` を付ける。`sticky` などの指定があれば維持する。遷移時に `static` なら、キーボードでは移動先の内側に枠を表示する。目印の表示中は `contain: layout` で、画面幅が変わっても縦線が対象の内側に収まるようにする。固定表示の要素はこの見出しや `nav` の外に置く。

```css
.route-start {
  position: relative;
  padding-inline-start: var(--space);
}
```

```js
import { focusRouteStart, routeOriginFromClick } from "melta-ds-mcp/route-focus";
import "melta-ds-mcp/route-focus.css";

// アプリのルーターが新しい画面を描き終えた時点で呼び出す関数を返す。
function onRouteClick(event) {
  const origin = routeOriginFromClick(event);
  return () => focusRouteStart(document.getElementById("title"), { origin });
}
```

- `routeOriginFromClick` には遷移を始めるリンクやボタンの元の `click` イベント（React なら `event.nativeEvent`）を渡す。キーボード操作でもクリック回数が 1 になることがあるため、ポインターの種類を優先する。
- `pointer` はクリック・タップ後に Shift を押しても見出しに線を出さない。`keyboard` は移動先の横に目印を表示する。履歴移動など起点が不明なときは既定の `auto` でブラウザの `:focus-visible` に従う。次の Tab でリンクやボタンに移ると、通常の枠が見える。
- 初期表示、キャンセルした遷移、別の操作やダイアログがフォーカスを受け取った後には呼ばない。履歴復元時は既存のフォーカスとスクロール位置を優先する。既定は `preventScroll: true`。スキップリンクで表示位置も移すときは `false` を指定する。通常のリンクや操作部品には各画面の `:focus-visible` を残し、`box-shadow` で描く枠は操作部品に限定する。
- 戻り値は移動先がフォーカスを受け取れたかを表す。操作方法は遷移ごとに記録し、以前の画面から引き継がない。操作部品を含めて一律にフォーカス枠を消さない。

---

## Web Card の配色

Tailwind CSS 4 で使う。下のHTMLを自分の画面に置くと、テーマ未設定時は白い面に濃色の文字が出る。

```html
<article class="relative bg-white text-slate-700 in-data-melta-card-theme:bg-[color:var(--bg-surface,light-dark(#ffffff,#1b1c1d))] in-data-melta-card-theme:text-[color:var(--text-default,light-dark(#3d4b5f,#eeeeee))] rounded-xl border border-slate-200 in-data-melta-card-theme:border-[color:var(--border-default,light-dark(#e2e8f0,#373839))] p-6 shadow-sm hover:border-blue-300 in-data-melta-card-theme:hover:border-[color:var(--text-accent,light-dark(#95b6ff,#6492ff))] transition-all">
  <h3 class="text-lg font-bold text-slate-900 in-data-melta-card-theme:text-[color:var(--text-heading,light-dark(#0f172a,#eeeeee))]">レビューの記録</h3>
  <p class="mt-2">前回のレビューで決めたことを確認できます。</p>
  <a href="/reviews" class="mt-6 inline-flex min-h-11 items-center underline after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 in-data-melta-card-theme:focus-visible:outline-[color:var(--text-accent,light-dark(#2b70ef,#6492ff))]">記録を読む</a>
</article>
```

暗い面では、次の配色を親要素にまとめて指定する。Cardの親に `data-melta-card-theme="plum"` を付ける。この属性を付けた領域だけがテーマを読む。製品に既に配色一式がある場合は、親に `data-melta-card-theme` を付ければその色を使える。背景・本文・見出し・補助文字・境界・フォーカスを一緒に用意し、各変数に有効なCSSの色を指定する。暗い領域には `color-scheme: dark`、明るい領域には `color-scheme: light` を指定する。変数が欠けた場合は、この明暗に対応するMeltaの色を使う。

```css
[data-melta-card-theme="plum"] {
  color-scheme: dark;
  --bg-surface: #312442;
  --text-heading: #fff5ff;
  --text-default: #e7dbef;
  --text-muted: #c5adcf;
  --border-default: #665371;
  --text-accent: #e8b5ff;
}
```

補助文字には `text-slate-500 in-data-melta-card-theme:text-[color:var(--text-muted,light-dark(#64748b,#a3a3a3))]` を使う。Tabで内側のリンクやボタンへ移動し、フォーカス枠がカード面に対して見えることを確認する。通常文字と面は4.5対1以上、フォーカス枠と隣り合う色は3対1以上を目安にする。

npmのJSONから実行時にクラスを取る場合は、そのファイルもTailwindの検出対象に加える。プロジェクト直下のCSSから `melta-ds-mcp` を使う例を示す。CSSを別の場所に置く場合はそこからの相対パスに直す。

```css
@import "tailwindcss";
@source "./node_modules/melta-ds-mcp/design/contracts/recipes/web/card.recipe.json";
@source "./node_modules/melta-ds-mcp/design/contracts/components/card.contract.json";
```

`melta-contracts` 単体を使う場合は、それぞれ `./node_modules/melta-contracts/recipes/web/card.recipe.json` と `./node_modules/melta-contracts/components/card.contract.json` を指定する。既存画面ではカードの面と、内側の見出し・本文・操作のクラスをセットで移行する。リンクが一つのカードでは擬似要素でタップ領域を面全体に広げられる。複数の操作を置くときは `after:absolute after:inset-0` を外す。

## Theme

| 設定 | 値 |
|------|-----|
| ダークモード | `OFF`（ライトモードのみ） |
| Primary | `#2B70EF`（白との比は丸めて4.50:1。通常文字のAA基準を下回るが、ブランド色として維持） |
| Font | Inter, Hiragino Sans, Noto Sans JP |
| Icon | Charcoal 207 個 + Lucide 15 個 |
| Locale | ja（日本語） |

> 詳細: `foundations/theme.md`
