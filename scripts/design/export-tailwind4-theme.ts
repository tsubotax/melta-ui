/**
 * export-tailwind4-theme.ts — Tailwind CSS 4 用のテーマ CSS を生成する。
 *
 * 生成元:
 * - design/contracts/tokens.json（ブランドカラー・本文色・書体・文字サイズ・影・字間）
 * - このファイルの TAILWIND3_COLORS（標準色 6 色相の、Tailwind CSS 3.4 での値）
 *
 * 出力先:
 * - web/theme.css（npm では `melta-ds-mcp/theme.css`）
 * - foundations/theme.md の BEGIN:tailwind4-theme 〜 END:tailwind4-theme の間
 *
 * なぜ要るか: Tailwind CSS 4 は設定を CSS の `@theme` で持つ。DESIGN.md の
 * Quick Reference にある Tailwind 3 の CDN 設定は 4 では読まれないので、
 * 何も足さないと文字サイズ・書体・影が Tailwind の既定に戻る
 * （本文が 18px / 行間 2.0 でなく 16px / 1.5 になる）。
 *
 * 目標は「DESIGN.md の CDN テンプレート（Tailwind 3）で描いた見本と同じ見た目」。
 * 載せる範囲は「Tailwind 3 の CDN 設定が持つもの」と「Tailwind 4 で値や既定がずれて、
 * melta の見本の見え方が変わるもの」（shadow-sm・標準色の値・outline-none・ボタンのカーソル）。
 * 角丸・余白・太さ・動き・shadow-md / shadow-xl は Tailwind 4 の既定が見本と同じなので
 * 載せない（tests/tailwind4-theme.spec.ts が確かめる）。
 *
 * セマンティックの変数（--bg-surface / --text-default 等）とダークモードは載せない。
 * - ダーク: melta の部品はライト専用の class で書かれている。OS の設定だけで変数を
 *   切り替えると、白い面に明るい文字が載る
 * - セマンティックの変数: :root に置くと、Card の部分テーマが持つ
 *   `var(--bg-surface, light-dark(...))` のフォールバックが働かなくなる
 *
 * drift-check が「再生成した内容と 2 つの出力先の一致」を監視する。
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { TAILWIND_LITERALS } from "./export-designmd.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "../..");

export const THEME_CSS_PATH = "web/theme.css";
export const THEME_DOC_PATH = "foundations/theme.md";
export const THEME_BEGIN = "<!-- BEGIN:tailwind4-theme (npm run design:theme で再生成) -->";
export const THEME_END = "<!-- END:tailwind4-theme -->";

interface ColorLeaf {
  value: string;
  tailwind?: string;
}

interface Tokens {
  color: {
    primary: Record<string, ColorLeaf>;
    body: ColorLeaf;
    semantic: Record<string, Record<string, ColorLeaf>>;
    status: Record<string, Record<string, ColorLeaf>>;
  };
  typography: {
    fontFamily: Record<string, { value: string[] }>;
    fontSize: Record<string, { size: string; lineHeight: string }>;
    letterSpacing: Record<string, { value: string }>;
    lineHeight: Record<string, { value: string }>;
  };
  elevation: Record<string, { value: string; tailwind: string }>;
  wireframe: Record<string, { value: string; tailwind: string }>;
}

/**
 * Tailwind CSS 4 で増えた色相。Tailwind CSS 3 には無いので、CDN の見本では色が出ない。
 * melta の契約と見本では使えない。
 */
export const TAILWIND4_ONLY_PALETTES = new Set(["mauve", "olive", "mist", "taupe"]);

/**
 * Tailwind の標準パレットの色相名（Tailwind CSS 4.3 時点）。tokens の class が
 * この名前のときに、値を下の表と突き合わせる。Tailwind が色相を増やしたらここに足す
 * （tests/tailwind4-theme.spec.ts が、同梱の Tailwind CSS 4 と突き合わせて知らせる）。
 */
export const TAILWIND_PALETTES = new Set([
  "slate", "gray", "zinc", "neutral", "stone",
  "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal",
  "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
  ...TAILWIND4_ONLY_PALETTES,
]);

/**
 * Tailwind CSS 3.4 の標準色のうち、melta の契約と文書が使う 6 色相の値。
 *
 * Tailwind CSS 4 の既定パレットは oklch で、同じ名前でも値が違う
 * （emerald-400 は #34d399 → #00d492 相当）。見本は Tailwind CSS 3 の値で
 * 描かれているので、この値で `--color-*` を固定する。
 * ここに無い色相（sky / indigo 等）は Tailwind CSS 4 の値のまま。
 * 契約や文書が新しい色相を使い始めたら、ここに足す（テストが知らせる）。
 */
export const TAILWIND3_COLORS: Record<string, Record<string, string>> = {
  slate: {
    50: "#f8fafc", 100: "#f1f5f9", 200: "#e2e8f0", 300: "#cbd5e1",
    400: "#94a3b8", 500: "#64748b", 600: "#475569", 700: "#334155",
    800: "#1e293b", 900: "#0f172a", 950: "#020617",
  },
  gray: {
    50: "#f9fafb", 100: "#f3f4f6", 200: "#e5e7eb", 300: "#d1d5db",
    400: "#9ca3af", 500: "#6b7280", 600: "#4b5563", 700: "#374151",
    800: "#1f2937", 900: "#111827", 950: "#030712",
  },
  red: {
    50: "#fef2f2", 100: "#fee2e2", 200: "#fecaca", 300: "#fca5a5",
    400: "#f87171", 500: "#ef4444", 600: "#dc2626", 700: "#b91c1c",
    800: "#991b1b", 900: "#7f1d1d", 950: "#450a0a",
  },
  amber: {
    50: "#fffbeb", 100: "#fef3c7", 200: "#fde68a", 300: "#fcd34d",
    400: "#fbbf24", 500: "#f59e0b", 600: "#d97706", 700: "#b45309",
    800: "#92400e", 900: "#78350f", 950: "#451a03",
  },
  emerald: {
    50: "#ecfdf5", 100: "#d1fae5", 200: "#a7f3d0", 300: "#6ee7b7",
    400: "#34d399", 500: "#10b981", 600: "#059669", 700: "#047857",
    800: "#065f46", 900: "#064e3b", 950: "#022c22",
  },
  blue: {
    50: "#eff6ff", 100: "#dbeafe", 200: "#bfdbfe", 300: "#93c5fd",
    400: "#60a5fa", 500: "#3b82f6", 600: "#2563eb", 700: "#1d4ed8",
    800: "#1e40af", 900: "#1e3a8a", 950: "#172554",
  },
};

/** 引用符を付けない書体名（CSS の総称ファミリー） */
const GENERIC_FAMILIES = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui",
  "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "emoji", "math", "fangsong",
]);

function loadTokens(): Tokens {
  return JSON.parse(readFileSync(resolve(root, "design/contracts/tokens.json"), "utf-8")) as Tokens;
}

/**
 * `--color-*` に固定する標準色（TAILWIND3_COLORS の全部）を返す。
 *
 * あわせて、melta が値を公表している標準色が表と食い違わないかを確かめる。
 * - tokens の color.semantic / color.status のうち、value が #rrggbb で、
 *   tailwind が「(bg-|text-|border-)?<標準の色名>-<数字>」の形のもの。
 *   不透明度つき（bg-emerald-500/[.12]）と var() の形は、値と class が 1 対 1 に
 *   ならないので対象外
 * - export-designmd が DESIGN.md front matter に実値で出している支援色
 *
 * 表に無い色相か、表と違う値か、Tailwind CSS 4 で増えた色相が来たら throw する。
 * Tailwind の標準色の名前のまま別の値を公表すると、CDN の見本（Tailwind 3 の値で描く）と
 * テーマで色が分かれる。
 */
export function collectPinnedPaletteColors(tokens: Tokens = loadTokens()): Map<string, string> {
  const check = (key: string, value: string, from: string): void => {
    const [hue, shade] = key.split("-");
    if (TAILWIND4_ONLY_PALETTES.has(hue)) {
      throw new Error(
        `標準色 ${key}（${from}）は Tailwind CSS 4 で増えた色相です。Tailwind CSS 3 の CDN テンプレートでは色が出ないので、使えません`
      );
    }
    const expected = TAILWIND3_COLORS[hue]?.[shade];
    if (!expected) {
      throw new Error(
        `標準色 ${key}（${from}）が TAILWIND3_COLORS にありません。テーマで値を固定できないので、表に足してください`
      );
    }
    if (expected !== value.toLowerCase()) {
      throw new Error(
        `標準色 ${key} の値が Tailwind CSS 3 と違います: ${value.toLowerCase()}（${from}）/ ${expected}（Tailwind CSS 3）`
      );
    }
  };
  const visit = (leaf: ColorLeaf, from: string): void => {
    if (!/^#[0-9a-f]{6}$/i.test(leaf.value)) return;
    const m = leaf.tailwind?.match(/^(?:bg-|text-|border-)?([a-z]+)-(\d{2,3})$/);
    if (!m || !TAILWIND_PALETTES.has(m[1])) return;
    check(`${m[1]}-${m[2]}`, leaf.value, from);
  };

  for (const [mode, group] of Object.entries(tokens.color.semantic)) {
    for (const [name, leaf] of Object.entries(group)) visit(leaf, `color.semantic.${mode}.${name}`);
  }
  for (const [status, group] of Object.entries(tokens.color.status)) {
    for (const [name, leaf] of Object.entries(group)) visit(leaf, `color.status.${status}.${name}`);
  }
  for (const [key, value] of Object.entries(TAILWIND_LITERALS)) {
    check(key, value, "DESIGN.md front matter の支援色");
  }

  const pinned = new Map<string, string>();
  for (const hue of Object.keys(TAILWIND3_COLORS).sort((a, b) => a.localeCompare(b))) {
    const shades = Object.keys(TAILWIND3_COLORS[hue]).sort((a, b) => Number(a) - Number(b));
    for (const shade of shades) pinned.set(`${hue}-${shade}`, TAILWIND3_COLORS[hue][shade]);
  }
  return pinned;
}

/**
 * Tailwind CSS 4 で値が変わった影の class。
 *
 * 4 は影の名前が 1 段ずれ、既定の shadow-sm が 3 の shadow にあたる濃い影になった。
 * shadow-md / shadow-xl は 3 と 4 で同じ値なので固定しない。tokens.json の md / overlay は
 * 1 層に簡略化した表記で、見本の描画（Tailwind 標準の 2 層）とは違う。固定すると
 * テーマだけ見本と影が変わる。
 */
const SHADOWS_CHANGED_IN_TAILWIND4 = new Set(["shadow-sm"]);

function fontStack(families: string[]): string {
  return families.map((f) => (GENERIC_FAMILIES.has(f) ? f : `"${f}"`)).join(", ");
}

/** Tailwind CSS 4 用のテーマ CSS（web/theme.css の中身）を返す */
export function buildTailwind4Theme(tokens: Tokens = loadTokens()): string {
  const lines: string[] = [];
  const decl = (name: string, value: string): void => {
    lines.push(`  --${name}: ${value};`);
  };

  lines.push(
    "/*",
    " * melta UI — Tailwind CSS 4 用のテーマ",
    " *",
    " * design/contracts/tokens.json と、Tailwind CSS 3 の標準色の値から生成している。",
    " * 直接編集しない（npm run design:theme で再生成）。",
    " *",
    " * エントリ CSS で tailwindcss の後に読み込む:",
    ' *   @import "tailwindcss";',
    ' *   @import "melta-ds-mcp/theme.css";',
    " */",
    "",
    "@theme {",
    "  /* ブランドカラーと本文色 */"
  );
  for (const [shade, leaf] of Object.entries(tokens.color.primary)) {
    decl(`color-primary-${shade}`, leaf.value);
  }
  decl("color-body", tokens.color.body.value);

  lines.push(
    "",
    "  /* melta の契約と文書が使う Tailwind の標準色（6 色相）。",
    "     Tailwind CSS 4 の既定は Tailwind CSS 3 と値が違うので、3 の値で固定する */"
  );
  for (const [key, value] of collectPinnedPaletteColors(tokens)) {
    decl(`color-${key}`, value);
  }

  lines.push("", "  /* ワイヤーフレーム用の色 */");
  for (const leaf of Object.values(tokens.wireframe)) {
    decl(`color-${leaf.tailwind}`, leaf.value);
  }

  lines.push("", "  /* 書体 */");
  for (const [name, leaf] of Object.entries(tokens.typography.fontFamily)) {
    decl(`font-${name}`, fontStack(leaf.value));
  }

  lines.push("", "  /* 文字サイズと行間（8 段すべて Tailwind の既定と違う） */");
  for (const [name, leaf] of Object.entries(tokens.typography.fontSize)) {
    decl(`text-${name}`, leaf.size);
    decl(`text-${name}--line-height`, leaf.lineHeight);
  }

  lines.push(
    "",
    "  /* 影。Tailwind CSS 4 は名前が 1 段ずれていて、既定の shadow-sm は",
    "     Tailwind CSS 3 の shadow にあたる濃い影になる。",
    "     shadow-md と shadow-xl は 3 と 4 で同じなので、ここには置かない */"
  );
  for (const leaf of Object.values(tokens.elevation)) {
    if (!SHADOWS_CHANGED_IN_TAILWIND4.has(leaf.tailwind)) continue;
    decl(leaf.tailwind, leaf.value);
  }
  lines.push("}", "");

  // 強制カラーの線種について: 利用先が書いた線種（focus-visible:outline-dashed 等）を残すには、
  // レイヤーの外の規則からその要素を外す必要がある。class の文字列からは「フォーカス時に効く
  // 線種か」を見分けられず（hover:outline-dashed でも一致する）、外した要素で印が消えうる。
  // 印が必ず出る方を取り、線種は実線にそろえる。
  const { lineHeight, letterSpacing } = tokens.typography;
  lines.push(
    "/*",
    " * 本文の字間と、見出しの行間・字間。base 層に置くので、text-lg などの utility が勝つ。",
    " *",
    " * 本文の行間は置いていない。Tailwind CSS 3 の CDN テンプレートにある",
    " * body の line-height: 2.0 は、後から入る Preflight の指定に負けて効いていない",
    " * （class の無い文字は行間 1.5 で描かれている）。行間 2.0 は text-base が持つ。",
    " */",
    "@layer base {",
    "  body {",
    `    letter-spacing: ${letterSpacing.body.value};`,
    "  }",
    "",
    "  h1, h2, h3, h4, h5, h6 {",
    `    line-height: ${lineHeight.heading.value};`,
    `    letter-spacing: ${letterSpacing.heading.value};`,
    "  }",
    "",
    "  /* Tailwind CSS 4 の Preflight は、ボタンのカーソルを矢印に戻した（3 は pointer）。",
    "     melta の見本は pointer を前提に書かれている。cursor-* の utility が勝つ */",
    "  button:not(:disabled),",
    '  [role="button"]:not(:disabled) {',
    "    cursor: pointer;",
    "  }",
    "}",
    "",
    "/*",
    " * Tailwind CSS 4 の outline-none は outline を消す（Tailwind CSS 3 は透明な",
    " * outline を残す）。強制カラーモードでは ring（box-shadow）が描かれないので、",
    " * focus:outline-none + focus:ring-2 の要素からフォーカスの印が無くなる。",
    " * outline-none を使う要素に限り、強制カラーのときだけ outline を戻す。",
    " *",
    " * 太さと位置は base 層に置く。outline-2 や -outline-offset-2 を書いた要素では",
    " * その指定が勝つ。ring-inset の要素は、内側に描く。",
    " */",
    "@layer base {",
    "  @media (forced-colors: active) {",
    '    [class*="outline-none"]:focus-visible {',
    "      outline-width: 2px;",
    "      outline-offset: 2px;",
    "    }",
    "",
    '    [class*="outline-none"][class*="ring-inset"]:focus-visible {',
    "      outline-offset: -2px;",
    "    }",
    "  }",
    "}",
    "",
    "/*",
    " * utilities 層の outline-style: none に勝たせるため、これだけレイヤーの外に置く。",
    " * outline-dashed などで線種を書いた要素も、強制カラーでは実線になる",
    " * （太さと位置は書いた値のまま）。",
    " */",
    "@media (forced-colors: active) {",
    '  [class*="outline-none"]:focus-visible {',
    "    outline-style: solid;",
    "  }",
    "}",
    ""
  );
  return lines.join("\n");
}

/** foundations/theme.md に埋め込むブロック（アンカーを含む） */
export function renderThemeDocBlock(theme: string = buildTailwind4Theme()): string {
  return `${THEME_BEGIN}\n\`\`\`css\n${theme}\`\`\`\n${THEME_END}`;
}

/** アンカーの間を差し替えた本文を返す。アンカーが無ければ throw */
export function injectThemeDocBlock(doc: string, block: string = renderThemeDocBlock()): string {
  const b = doc.indexOf(THEME_BEGIN);
  const e = doc.indexOf(THEME_END);
  if (b < 0 || e < b) {
    throw new Error(`${THEME_DOC_PATH} に ${THEME_BEGIN} 〜 ${THEME_END} のアンカーがありません`);
  }
  // アンカーが 2 組あると、どちらを書き換えるか決められない
  if (doc.indexOf(THEME_BEGIN, b + 1) >= 0 || doc.indexOf(THEME_END, e + 1) >= 0) {
    throw new Error(`${THEME_DOC_PATH} にテーマのアンカーが 2 組以上あります`);
  }
  return doc.slice(0, b) + block + doc.slice(e + THEME_END.length);
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const theme = buildTailwind4Theme();

  const cssPath = resolve(root, THEME_CSS_PATH);
  let cssBefore = "";
  try {
    cssBefore = readFileSync(cssPath, "utf-8");
  } catch {
    // 初回生成
  }
  if (cssBefore !== theme) {
    writeFileSync(cssPath, theme, "utf-8");
    console.log(`  ✅ ${THEME_CSS_PATH} を生成しました`);
  } else {
    console.log(`  ✅ ${THEME_CSS_PATH} は最新です（変更なし）`);
  }

  const docPath = resolve(root, THEME_DOC_PATH);
  const docBefore = readFileSync(docPath, "utf-8");
  const docAfter = injectThemeDocBlock(docBefore, renderThemeDocBlock(theme));
  if (docAfter !== docBefore) {
    writeFileSync(docPath, docAfter, "utf-8");
    console.log(`  ✅ ${THEME_DOC_PATH} のテーマのブロックを更新しました`);
  } else {
    console.log(`  ✅ ${THEME_DOC_PATH} のテーマのブロックは最新です（変更なし）`);
  }
}
