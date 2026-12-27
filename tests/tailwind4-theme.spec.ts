/**
 * Tailwind CSS 4 用テーマ（web/theme.css）の検査。
 *
 * 生成したテーマを Tailwind CSS 4 の本体でコンパイルし、出てきた CSS を
 * design/contracts/tokens.json と突き合わせる。ブラウザは使わない。
 *
 * テーマの目標は「DESIGN.md の CDN テンプレート（Tailwind CSS 3）で描いた見本と同じ見た目」。
 *
 * 見ていること:
 * - tokens が決めている値（文字サイズ・書体・色・shadow-sm）が、そのとおりに出る
 * - 契約と見本が使う標準色は、Tailwind CSS 3 の値で出る
 * - テーマに載せていない項目（角丸・余白・太さ・動き・重なり順・shadow-md / shadow-xl）は、
 *   Tailwind CSS 4 の既定が見本と同じ値である
 * - 見出しの行間は base 層にあり、text-lg などの utility が勝つ。本文の行間は置かない
 * - セマンティック変数とダークの切り替えを含まない
 * - 強制カラー用の規則が、利用先の outline の指定を上書きしない形になっている
 * - 文書（foundations/theme.md）に手で書いたダークモードの CSS が、tokens と同じ値を持つ
 *
 * 実ブラウザでの見え方（強制カラーのフォーカス表示、ダークモードの切り替え）は tailwind4-theme-browser.spec.ts。
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { test, expect } from "@playwright/test";
import postcss, { type AtRule, type ChildNode, type Container, type Root, type Rule } from "postcss";
import { codeBlocks } from "../scripts/design/doc-code-blocks.js";
import {
  buildTailwind4Theme,
  collectPinnedPaletteColors,
  injectThemeDocBlock,
  renderThemeDocBlock,
  TAILWIND3_COLORS,
  TAILWIND4_ONLY_PALETTES,
  TAILWIND_PALETTES,
  THEME_BEGIN,
  THEME_CSS_PATH,
  THEME_DOC_PATH,
  THEME_END,
} from "../scripts/design/export-tailwind4-theme.js";
import { darkModeSample } from "./support/doc-samples.js";
import { createTailwind4Compiler, tailwind4DefaultTheme } from "./support/tailwind4-compile.js";

const tokens = JSON.parse(readFileSync(resolve("design/contracts/tokens.json"), "utf-8"));

// ---------------------------------------------------------------------------
// コンパイルと読み取りの道具
// ---------------------------------------------------------------------------

interface Compiled {
  css: string;
  root: Root;
  /** theme 層に出た変数（`--text-base` → `1.125rem`） */
  vars: Map<string, string>;
  /** utilities 層の `.<cls>` の宣言。無ければ null */
  utility(cls: string): Map<string, string> | null;
  /** var() をテーマの値で置き換え、`calc(<n>rem * <m>)` を計算した結果 */
  resolve(value: string): string;
}

/** エントリ CSS（`@import "tailwindcss";` + テーマ）を、candidates の class でビルドする */
async function compileTheme(theme: string | null, candidates: string[]): Promise<Compiled> {
  const compiler = await createTailwind4Compiler(theme);
  const css = compiler.build(candidates);
  const root = postcss.parse(css);

  const vars = new Map<string, string>();
  for (const layer of layers(root, "theme")) {
    layer.walkDecls((decl) => {
      if (decl.prop.startsWith("--")) vars.set(decl.prop, decl.value);
    });
  }

  const utility = (cls: string): Map<string, string> | null => {
    let found: Map<string, string> | null = null;
    for (const layer of layers(root, "utilities")) {
      layer.each((node) => {
        if (node.type === "rule" && node.selector === `.${cls}`) {
          found = new Map();
          node.each((child) => {
            if (child.type === "decl") found!.set(child.prop, child.value);
          });
        }
      });
    }
    return found;
  };

  const resolveValue = (value: string): string => {
    let out = value;
    for (let i = 0; i < 20; i++) {
      // var(--name) / var(--name, fallback)。fallback は 1 段までの入れ子の括弧を含められる
      const m = /var\((--[\w-]+)(?:,\s*((?:[^()]|\([^()]*\))*))?\)/.exec(out);
      if (!m) break;
      const replacement = vars.get(m[1]) ?? m[2];
      if (replacement === undefined) throw new Error(`未定義の変数 ${m[1]}（${value}）`);
      out = out.slice(0, m.index) + replacement.trim() + out.slice(m.index + m[0].length);
    }
    const calc = /^calc\(([\d.]+)rem \* ([\d.]+)\)$/.exec(out);
    return calc ? `${Number(calc[1]) * Number(calc[2])}rem` : out;
  };

  return { css, root, vars, utility, resolve: resolveValue };
}

/** `@layer <name> { ... }` のブロック（宣言だけの `@layer a, b;` は除く） */
function layers(root: Root, name: string): AtRule[] {
  const found: AtRule[] = [];
  root.each((node) => {
    if (node.type === "atrule" && node.name === "layer" && node.params === name && node.nodes) {
      found.push(node);
    }
  });
  return found;
}

/** 宣言 1 つを解決して返す。class か宣言が無ければ、検査の前提が崩れているので落とす */
function declared(compiled: Compiled, cls: string, prop: string): string {
  const decls = compiled.utility(cls);
  if (!decls) throw new Error(`.${cls} の CSS が出ていません`);
  const value = decls.get(prop);
  if (value === undefined) throw new Error(`.${cls} に ${prop} がありません`);
  return compiled.resolve(value);
}

const stripSpaces = (value: string): string => value.replace(/\s+/g, "");

/** `#fff` と `#ffffff` を同じに扱う */
function normalizeHex(value: string): string {
  const v = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : v;
}

/** 書体名の並び（引用符の有無は見ない） */
const fontFamilies = (value: string): string[] =>
  value.split(",").map((f) => f.trim().replace(/^["']|["']$/g, ""));

/** tokens の色のうち、値が #rrggbb で、class が Tailwind の色 utility として書けるもの */
function colorTokenCases(): Array<{ path: string; cls: string; prop: string; value: string }> {
  const cases: Array<{ path: string; cls: string; prop: string; value: string }> = [];
  const visit = (node: unknown, path: string): void => {
    if (!node || typeof node !== "object") return;
    const leaf = node as { value?: unknown; tailwind?: unknown };
    if (typeof leaf.value === "string" && typeof leaf.tailwind === "string") {
      // 不透明度つき（bg-emerald-500/[.12]）と任意値（bg-[var(--bg-page)]）は、
      // class と値が 1 対 1 にならないので対象外
      if (!/^#[0-9a-f]{6}$/i.test(leaf.value) || /[\[\]/]/.test(leaf.tailwind)) return;
      const m = /^(bg|text|border)-(.+)$/.exec(leaf.tailwind);
      const prefix = m ? m[1] : "bg";
      const color = m ? m[2] : leaf.tailwind;
      const prop = prefix === "bg" ? "background-color" : prefix === "text" ? "color" : "border-color";
      cases.push({ path, cls: `${prefix}-${color}`, prop, value: leaf.value });
      return;
    }
    for (const [key, child] of Object.entries(node)) visit(child, `${path}.${key}`);
  };
  visit(tokens.color, "color");
  return cases;
}

/** recipes/web/*.recipe.json の `tailwind` に書かれた class（重複なし） */
function recipeClasses(): string[] {
  const dir = resolve("design/contracts/recipes/web");
  const classes = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (key === "tailwind" && typeof value === "string") {
        for (const cls of value.split(/\s+/).filter(Boolean)) classes.add(cls);
      } else {
        visit(value);
      }
    }
  };
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".recipe.json"))) {
    visit(JSON.parse(readFileSync(join(dir, file), "utf-8")));
  }
  return [...classes];
}

/** 文字列に出てくる Tailwind の標準色（`bg-emerald-400` → `emerald-400`）。出てきた順、重複なし */
function standardColorsIn(text: string): string[] {
  const color = new RegExp(
    `(?<![\\w-])(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|divide|outline|fill|stroke|from|via|to|accent|caret|decoration|placeholder|shadow)-(${[...TAILWIND_PALETTES].join("|")})-(\\d{2,3})(?![\\w])`,
    "g"
  );
  return [...new Set([...text.matchAll(color)].map((m) => `${m[1]}-${m[2]}`))];
}

/**
 * 契約（tokens / 部品の契約 / recipe）と、components・patterns の HTML の見本に出てくる
 * Tailwind の標準色。`emerald-400` → 最初に見つけたファイル。
 */
function standardColorsInUse(): Map<string, string> {
  const found = new Map<string, string>();
  const scan = (text: string, file: string): void => {
    for (const key of standardColorsIn(text)) {
      if (!found.has(key)) found.set(key, file);
    }
  };
  const walk = (dir: string, accept: (name: string) => boolean, read: (text: string) => string): void => {
    for (const entry of readdirSync(resolve(dir), { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path, accept, read);
      else if (accept(entry.name)) scan(read(readFileSync(resolve(path), "utf-8")), path);
    }
  };
  const whole = (text: string): string => text;
  // md は HTML の見本（```html のブロック）だけを見る。本文の説明は対象にしない
  const htmlBlocks = (text: string): string =>
    codeBlocks(text)
      .filter((block) => block.lang === "html")
      .map((block) => block.code)
      .join("\n");

  scan(readFileSync(resolve("design/contracts/tokens.json"), "utf-8"), "design/contracts/tokens.json");
  walk("design/contracts/components", (name) => name.endsWith(".json"), whole);
  walk("design/contracts/recipes", (name) => name.endsWith(".json"), whole);
  walk("components", (name) => name.endsWith(".md"), htmlBlocks);
  walk("patterns", (name) => name.endsWith(".md"), htmlBlocks);
  return found;
}

/** candidates のうち、CSS を 1 つも出さなかった class */
async function classesWithoutCss(theme: string | null, candidates: string[]): Promise<string[]> {
  const compiler = await createTailwind4Compiler(theme);
  const silent: string[] = [];
  let previous = compiler.build([]);
  for (const cls of candidates) {
    // build は class を足し込んでいく。出力が変わらなければ、その class は CSS を出していない
    const next = compiler.build([cls]);
    if (next === previous) silent.push(cls);
    previous = next;
  }
  return silent;
}

/** レイヤーの外にある規則（`@layer` / `@property` 以外のトップレベル） */
function unlayeredNodes(root: Root): ChildNode[] {
  return root.nodes.filter(
    (node) =>
      node.type !== "comment" &&
      !(node.type === "atrule" && (node.name === "layer" || node.name === "property"))
  );
}

function rulesIn(container: Container): Rule[] {
  const rules: Rule[] = [];
  container.walkRules((rule) => {
    rules.push(rule);
  });
  return rules;
}

function declsOf(rule: Rule): Record<string, string> {
  const decls: Record<string, string> = {};
  rule.each((node) => {
    if (node.type === "decl") decls[node.prop] = node.value;
  });
  return decls;
}

const theme = buildTailwind4Theme();
const fontSizeClasses = Object.values(tokens.typography.fontSize).map((t: any) => t.tailwind as string);

// ---------------------------------------------------------------------------
// tokens と同じ値が出る
// ---------------------------------------------------------------------------

test.describe("Tailwind CSS 4 用テーマ: tokens と同じ値が出る", () => {
  test("文字サイズと行間の 8 段", async () => {
    const compiled = await compileTheme(theme, fontSizeClasses);
    const entries = Object.entries(tokens.typography.fontSize) as Array<[string, any]>;
    expect(entries).toHaveLength(8);
    for (const [name, token] of entries) {
      expect(declared(compiled, token.tailwind, "font-size"), `${name} の大きさ`).toBe(token.size);
      expect(declared(compiled, token.tailwind, "line-height"), `${name} の行間`).toBe(
        token.lineHeight
      );
    }
  });

  test("書体（font-sans / font-mono とページ既定の書体）", async () => {
    const compiled = await compileTheme(theme, ["font-sans", "font-mono"]);
    for (const token of Object.values(tokens.typography.fontFamily) as any[]) {
      expect(fontFamilies(declared(compiled, token.tailwind, "font-family"))).toEqual(token.value);
    }
    // Preflight は html の書体に --default-font-family（= --font-sans）を使う
    const defaultFont = compiled.resolve(compiled.vars.get("--default-font-family") ?? "");
    expect(fontFamilies(defaultFont)).toEqual(tokens.typography.fontFamily.sans.value);
  });

  test("影: shadow-sm は tokens の値に固定し、shadow-md / shadow-xl は Tailwind の既定のまま", async () => {
    const elevations = (Object.values(tokens.elevation) as any[]).filter((t) => t.value !== "none");
    // tokens が影を足したら、固定するか既定のままでよいかをここで決める
    expect(elevations.map((t) => t.tailwind)).toEqual(["shadow-sm", "shadow-md", "shadow-xl"]);
    const classes = elevations.map((t) => t.tailwind);
    const compiled = await compileTheme(theme, classes);
    const bare = await compileTheme(null, classes);

    // shadow-sm: Tailwind CSS 4 は名前が 1 段ずれ、既定が 3 の shadow にあたる濃い影になった
    expect(declared(compiled, "shadow-sm", "--tw-shadow")).toBe(tokens.elevation.sm.value);
    expect(declared(bare, "shadow-sm", "--tw-shadow")).toBe(
      "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)"
    );

    // shadow-md / shadow-xl: Tailwind CSS 3 と 4 で同じ 2 層の影。CDN の見本もこの影で
    // 描かれているので、テーマは触らない。tokens の値（1 層の簡略表記）で固定すると、
    // テーマだけ見本と影が変わる
    const tailwind3: Record<string, string> = {
      "shadow-md": "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
      "shadow-xl": "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
    };
    for (const [cls, value] of Object.entries(tailwind3)) {
      expect(declared(compiled, cls, "--tw-shadow"), `${cls}（テーマあり）`).toBe(value);
      expect(declared(bare, cls, "--tw-shadow"), `${cls}（Tailwind CSS 4 の既定）`).toBe(value);
    }
    // テーマが宣言する影は shadow-sm だけ
    const shadowDecls: string[] = [];
    postcss.parse(theme).walkDecls(/^--shadow-/, (decl) => {
      shadowDecls.push(decl.prop);
    });
    expect(shadowDecls).toEqual(["--shadow-sm"]);
  });

  test("色（tokens が #rrggbb と class の両方を持つものすべて）", async () => {
    const cases = colorTokenCases();
    // primary 11 + body + セマンティック + ステータスで 39（2026-12 時点）。
    // 対象を取りこぼして素通りしないよう、下限を置く
    expect(cases.length).toBeGreaterThanOrEqual(30);
    const compiled = await compileTheme(theme, cases.map((c) => c.cls));
    for (const c of cases) {
      expect(normalizeHex(declared(compiled, c.cls, c.prop)), `${c.path}（${c.cls}）`).toBe(
        normalizeHex(c.value)
      );
    }
  });

  test("ワイヤーフレーム用の色", async () => {
    const wireframe = Object.values(tokens.wireframe) as any[];
    expect(wireframe).toHaveLength(6);
    const compiled = await compileTheme(theme, wireframe.map((t) => `bg-${t.tailwind}`));
    for (const token of wireframe) {
      expect(normalizeHex(declared(compiled, `bg-${token.tailwind}`, "background-color"))).toBe(
        normalizeHex(token.value)
      );
    }
  });

  test("固定した標準色は Tailwind CSS 3 の値で出る（Tailwind CSS 4 の既定は oklch）", async () => {
    const pinned = [...collectPinnedPaletteColors()];
    // 6 色相 × 11 段（50 / 100 〜 900 / 950）。tailwindcss 3.4.19 の colors から取った値を、
    // 生成器の表とは別にここにも持つ。tokens が値を持つのは一部だけなので、
    // 片方だけ書き換わったときに気づけるようにする
    const tailwind3: Record<string, string> = {
      amber: "#fffbeb #fef3c7 #fde68a #fcd34d #fbbf24 #f59e0b #d97706 #b45309 #92400e #78350f #451a03",
      blue: "#eff6ff #dbeafe #bfdbfe #93c5fd #60a5fa #3b82f6 #2563eb #1d4ed8 #1e40af #1e3a8a #172554",
      emerald: "#ecfdf5 #d1fae5 #a7f3d0 #6ee7b7 #34d399 #10b981 #059669 #047857 #065f46 #064e3b #022c22",
      gray: "#f9fafb #f3f4f6 #e5e7eb #d1d5db #9ca3af #6b7280 #4b5563 #374151 #1f2937 #111827 #030712",
      red: "#fef2f2 #fee2e2 #fecaca #fca5a5 #f87171 #ef4444 #dc2626 #b91c1c #991b1b #7f1d1d #450a0a",
      slate: "#f8fafc #f1f5f9 #e2e8f0 #cbd5e1 #94a3b8 #64748b #475569 #334155 #1e293b #0f172a #020617",
    };
    const shades = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];
    const expected = Object.entries(tailwind3).flatMap(([hue, values]) =>
      values.split(" ").map((value, i) => [`${hue}-${shades[i]}`, value])
    );
    expect(pinned).toEqual(expected);
    expect(pinned).toHaveLength(66);
    const compiled = await compileTheme(theme, pinned.map(([key]) => `bg-${key}`));
    for (const [key, value] of pinned) {
      expect(value, key).toMatch(/^#[0-9a-f]{6}$/);
      expect(declared(compiled, `bg-${key}`, "background-color"), key).toBe(value);
    }
    // 不透明度つきでも同じ色から作る（focus:ring-primary-500/50 と同じ形）
    const withAlpha = await compileTheme(theme, ["bg-slate-900/50"]);
    expect(withAlpha.css).toContain("color-mix(in oklab, var(--color-slate-900) 50%, transparent)");
    // 固定していない色相は Tailwind CSS 4 の既定のまま（テーマが関係ない色まで変えていない）
    const untouched = await compileTheme(theme, ["bg-sky-500"]);
    expect(declared(untouched, "bg-sky-500", "background-color")).toMatch(/^oklch\(/);
  });

  test("契約と見本が使う標準色は、すべて固定した色相に入っている", () => {
    const used = standardColorsInUse();
    // 対象を取りこぼして素通りしないよう、下限を置く（2026-12 時点で 40 色あまり）
    expect(used.size).toBeGreaterThanOrEqual(30);
    const missing = [...used.entries()]
      .filter(([key]) => {
        const [hue, shade] = key.split("-");
        return TAILWIND3_COLORS[hue]?.[shade] === undefined;
      })
      .map(([key, file]) => `${key}（${file}）`);
    // ここで落ちたら:
    // - Tailwind CSS 3 にもある色相（sky / indigo 等）→ TAILWIND3_COLORS に足す。足さないと、
    //   その色だけ Tailwind CSS 4 の値（oklch）で描かれ、CDN の見本と色が分かれる
    // - Tailwind CSS 4 で増えた色相（mauve / olive / mist / taupe）→ 使わない。
    //   Tailwind CSS 3 の CDN の見本では色が出ない
    expect(missing).toEqual([]);
  });

  test("標準色の走査は、Tailwind CSS 4 で増えた色相も拾う", () => {
    // 走査の対象から漏れると、CDN では色が出ない class が見本に入っても気づけない
    expect(
      standardColorsIn('<div class="bg-mist-100 text-olive-700 hover:border-slate-200 ring-taupe-500/50 mauve-50">')
    ).toEqual(["mist-100", "olive-700", "slate-200", "taupe-500"]);
    for (const hue of TAILWIND4_ONLY_PALETTES) {
      expect(TAILWIND3_COLORS[hue], `${hue} は Tailwind CSS 3 に無いので、固定する表にも無い`).toBeUndefined();
    }
  });

  test("色相の一覧は、同梱の Tailwind CSS 4 が持つ色相と一致する", () => {
    // Tailwind が色相を増やしたのに一覧へ足し忘れると、その色相だけ走査から漏れる
    const shipped = new Set(
      [...tailwind4DefaultTheme().matchAll(/--color-([a-z]+)-500:/g)].map((m) => m[1])
    );
    expect(shipped.size).toBeGreaterThanOrEqual(22);
    expect([...shipped].sort()).toEqual([...TAILWIND_PALETTES].sort());
  });
});

// ---------------------------------------------------------------------------
// テーマに載せていない項目
// ---------------------------------------------------------------------------

test.describe("Tailwind CSS 4 用テーマ: 載せていない項目は Tailwind CSS 4 の既定がトークンと同じ", () => {
  test("角丸", async () => {
    const radius = tokens.radius as Record<string, any>;
    const compiled = await compileTheme(theme, Object.values(radius).map((t) => t.tailwind));
    for (const name of ["sm", "md", "lg"]) {
      expect(declared(compiled, radius[name].tailwind, "border-radius"), name).toBe(
        radius[name].value
      );
    }
    // rounded-full は 9999px ではなく「無限大」で出る。完全な丸みになる点は同じ
    expect(["calc(infinity * 1px)", radius.full.value]).toContain(
      declared(compiled, radius.full.tailwind, "border-radius")
    );
  });

  test("余白（4px グリッドの 11 段）", async () => {
    const spacing = Object.values(tokens.spacing) as any[];
    expect(spacing).toHaveLength(11);
    const compiled = await compileTheme(theme, spacing.map((t) => `p-${t.tailwind}`));
    for (const token of spacing) {
      expect(declared(compiled, `p-${token.tailwind}`, "padding"), `p-${token.tailwind}`).toBe(
        token.rem
      );
    }
  });

  test("文字の太さ・動き・重なり順", async () => {
    const weights = Object.values(tokens.typography.fontWeight) as any[];
    const durations = Object.values(tokens.motion.duration) as any[];
    const easings = Object.values(tokens.motion.easing) as any[];
    const zIndexes = Object.values(tokens.zIndex) as any[];
    const compiled = await compileTheme(
      theme,
      [...weights, ...durations, ...easings, ...zIndexes].map((t) => t.tailwind)
    );
    for (const token of weights) {
      expect(declared(compiled, token.tailwind, "font-weight"), token.tailwind).toBe(
        String(token.value)
      );
    }
    for (const token of durations) {
      expect(declared(compiled, token.tailwind, "transition-duration"), token.tailwind).toBe(
        token.value
      );
    }
    for (const token of easings) {
      expect(
        stripSpaces(declared(compiled, token.tailwind, "transition-timing-function")),
        token.tailwind
      ).toBe(stripSpaces(token.value));
    }
    for (const token of zIndexes) {
      expect(declared(compiled, token.tailwind, "z-index"), token.tailwind).toBe(
        String(token.value)
      );
    }
  });
});

// ---------------------------------------------------------------------------
// レイヤーの構造
// ---------------------------------------------------------------------------

test.describe("Tailwind CSS 4 用テーマ: レイヤーの構造", () => {
  test("本文の字間と見出しの行間は base 層にあり、utility が勝つ。本文の行間は置かない", async () => {
    const compiled = await compileTheme(theme, ["text-lg"]);

    // utilities は base より後ろのレイヤー（= 同じ要素なら utility が勝つ）
    const order = compiled.root.nodes.find(
      (node) => node.type === "atrule" && node.name === "layer" && !node.nodes
    ) as AtRule;
    const names = order.params.split(",").map((n) => n.trim());
    expect(names.indexOf("base")).toBeGreaterThanOrEqual(0);
    expect(names.indexOf("utilities")).toBeGreaterThan(names.indexOf("base"));

    const baseRules = layers(compiled.root, "base").flatMap(rulesIn);
    const body = baseRules.filter((r) => r.selector === "body").map(declsOf);
    const headings = baseRules.filter((r) => r.selector === "h1, h2, h3, h4, h5, h6").map(declsOf);
    // 本文は字間だけ。CDN テンプレートの body の line-height: 2.0 は、Tailwind CSS 3 の
    // Preflight（body { line-height: inherit }）が後から入って効いていない。ここで 2.0 を
    // 置くと、class の無い文字の行間が見本（1.5）と変わり、見本の 3 割で高さがずれる
    expect(body).toEqual([{ "letter-spacing": tokens.typography.letterSpacing.body.value }]);
    expect(headings).toContainEqual({
      "line-height": tokens.typography.lineHeight.heading.value,
      "letter-spacing": tokens.typography.letterSpacing.heading.value,
    });

    // h3.text-lg では text-lg の行間（1.5）になる。見出しの 1.4 に戻らない
    expect(declared(compiled, "text-lg", "line-height")).toBe(
      tokens.typography.fontSize.lg.lineHeight
    );
    expect(tokens.typography.fontSize.lg.lineHeight).not.toBe(
      tokens.typography.lineHeight.heading.value
    );
  });

  test("ボタンのカーソルは base 層で pointer にし、cursor-* の utility が勝つ", async () => {
    const compiled = await compileTheme(theme, ["cursor-not-allowed"]);
    const cursor = layers(compiled.root, "base")
      .flatMap(rulesIn)
      .filter((rule) => declsOf(rule).cursor !== undefined)
      .map((rule) => [rule.selector.replace(/\s+/g, " "), declsOf(rule)]);
    // 無効なボタンは対象外（Tailwind CSS 3 の Preflight と同じ）
    expect(cursor).toEqual([
      ['button:not(:disabled), [role="button"]:not(:disabled)', { cursor: "pointer" }],
    ]);
    expect(declared(compiled, "cursor-not-allowed", "cursor")).toBe("not-allowed");

    // テーマが無いと、この指定は無い（Tailwind CSS 4 の既定は矢印）
    const bare = await compileTheme(null, ["cursor-not-allowed"]);
    expect(
      layers(bare.root, "base")
        .flatMap(rulesIn)
        .filter((rule) => declsOf(rule).cursor === "pointer")
    ).toHaveLength(0);
  });

  test("レイヤーの外に出すのは、強制カラーの outline-style だけ", async () => {
    const compiled = await compileTheme(theme, ["text-lg", "outline-none", "focus:outline-none"]);
    const outside = unlayeredNodes(compiled.root);
    expect(outside).toHaveLength(1);

    const media = outside[0] as AtRule;
    expect(media.type).toBe("atrule");
    expect(media.name).toBe("media");
    expect(media.params).toBe("(forced-colors: active)");

    // 太さ・位置・outline の一括指定をここに書くと、利用先の outline-2 や
    // -outline-offset-2 より優先されてしまう（レイヤーの外は utilities 層に勝つ）
    const rules = rulesIn(media);
    expect(rules).toHaveLength(1);
    expect(rules[0].selector).toBe('[class*="outline-none"]:focus-visible');
    expect(declsOf(rules[0])).toEqual({ "outline-style": "solid" });
  });

  test("強制カラーの太さと位置は base 層にあり、ring-inset の要素は内側に描く", async () => {
    const compiled = await compileTheme(theme, ["outline-none"]);
    const forced: Rule[] = [];
    for (const layer of layers(compiled.root, "base")) {
      layer.walkAtRules("media", (media) => {
        if (media.params === "(forced-colors: active)") forced.push(...rulesIn(media));
      });
    }
    expect(forced.map((r) => [r.selector, declsOf(r)])).toEqual([
      ['[class*="outline-none"]:focus-visible', { "outline-width": "2px", "outline-offset": "2px" }],
      ['[class*="outline-none"][class*="ring-inset"]:focus-visible', { "outline-offset": "-2px" }],
    ]);

    // Tailwind CSS 4 の outline-none が消すのは outline-style だけ。
    // 太さや位置まで書くようになったら、base 層の指定が負けるので設計を見直す
    expect(compiled.utility("outline-none")).toEqual(
      new Map([
        ["--tw-outline-style", "none"],
        ["outline-style", "none"],
      ])
    );
  });

  test("セマンティック変数とダークの切り替えを含まない", () => {
    const root = postcss.parse(theme);

    // トップレベルは @theme / @layer base / 強制カラーの @media だけ
    const top = root.nodes
      .filter((node) => node.type !== "comment")
      .map((node) => (node.type === "atrule" ? `@${node.name} ${node.params}`.trim() : node.type));
    expect(top).toEqual(["@theme", "@layer base", "@layer base", "@media (forced-colors: active)"]);

    // @theme に置くのは Tailwind の名前空間（色・書体・文字サイズ・影）だけ
    const themeBlock = root.nodes.find((n) => n.type === "atrule" && n.name === "theme") as AtRule;
    const props: string[] = [];
    themeBlock.walkDecls((decl) => {
      props.push(decl.prop);
    });
    expect(props.length).toBeGreaterThan(50);
    for (const prop of props) expect(prop).toMatch(/^--(color|font|text|shadow)-/);

    // セマンティック変数（--bg-surface 等）と、その別名（--color-bg-surface 等）を定義しない。
    // :root に置くと、Card の部分テーマが持つ var(--bg-surface, light-dark(...)) の
    // フォールバックが働かなくなる
    const semantic = Object.values(tokens.color.semantic.light) as any[];
    expect(semantic.length).toBeGreaterThan(10);
    const declaredProps = new Set<string>();
    root.walkDecls((decl) => {
      declaredProps.add(decl.prop);
    });
    for (const token of semantic) {
      expect(declaredProps.has(token.cssVar), token.cssVar).toBe(false);
      expect(declaredProps.has(`--color-${token.cssVar.slice(2)}`), token.cssVar).toBe(false);
    }

    // ダークの切り替えを持たない（OS の設定だけでライト専用の画面の色が変わらない）
    expect(theme).not.toMatch(/prefers-color-scheme|data-theme|\.dark\b|color-scheme|light-dark\(/);
    // 規則を持つのは body・見出し・outline-none の要素だけ（:root / html / * を持たない）
    const selectors: string[] = [];
    root.walkRules((rule) => {
      selectors.push(rule.selector);
    });
    expect(selectors.map((selector) => selector.replace(/\s+/g, " "))).toEqual([
      "body",
      "h1, h2, h3, h4, h5, h6",
      'button:not(:disabled), [role="button"]:not(:disabled)',
      '[class*="outline-none"]:focus-visible',
      '[class*="outline-none"][class*="ring-inset"]:focus-visible',
      '[class*="outline-none"]:focus-visible',
    ]);
  });
});

// ---------------------------------------------------------------------------
// 利用の場面
// ---------------------------------------------------------------------------

test.describe("Tailwind CSS 4 用テーマ: 利用の場面", () => {
  test("Web の recipe に書かれた class は、すべて CSS を出す", async () => {
    const classes = recipeClasses();
    expect(classes.length).toBeGreaterThan(150);
    // Tailwind の class ではないもの（melta 側の CSS で定義する）
    const notTailwind = ["skeleton-pulse"];
    expect(await classesWithoutCss(theme, classes)).toEqual(notTailwind);
  });

  test("テーマが無いと Tailwind CSS 4 の既定に戻る（この検査がテーマの有無を見分けられること）", async () => {
    const compiled = await compileTheme(null, ["text-base", "shadow-sm", "font-sans", "bg-red-600"]);
    expect(declared(compiled, "text-base", "font-size")).toBe("1rem");
    expect(declared(compiled, "text-base", "line-height")).toBe("calc(1.5 / 1)");
    expect(declared(compiled, "shadow-sm", "--tw-shadow")).not.toBe(tokens.elevation.sm.value);
    expect(fontFamilies(declared(compiled, "font-sans", "font-family"))).not.toEqual(
      tokens.typography.fontFamily.sans.value
    );
    expect(declared(compiled, "bg-red-600", "background-color")).toMatch(/^oklch\(/);

    // primary / body / text-xxs は Tailwind に無いので、テーマが無いと CSS が出ない
    const silent = await classesWithoutCss(null, ["bg-primary-500", "text-body", "text-xxs"]);
    expect(silent).toEqual(["bg-primary-500", "text-body", "text-xxs"]);
  });

  test("利用先がテーマの後ろに書いた @theme が勝つ", async () => {
    const override = `${theme}\n@theme {\n  --font-sans: "Noto Sans JP", sans-serif;\n  --color-primary-500: #123456;\n}\n`;
    const compiled = await compileTheme(override, ["font-sans", "bg-primary-500", "text-base"]);
    expect(fontFamilies(declared(compiled, "font-sans", "font-family"))).toEqual([
      "Noto Sans JP",
      "sans-serif",
    ]);
    expect(declared(compiled, "bg-primary-500", "background-color")).toBe("#123456");
    // 上書きしていない値はテーマのまま
    expect(declared(compiled, "text-base", "font-size")).toBe(tokens.typography.fontSize.base.size);
  });
});

// ---------------------------------------------------------------------------
// 生成物
// ---------------------------------------------------------------------------

test.describe("Tailwind CSS 4 用テーマ: 生成物", () => {
  test("web/theme.css と foundations/theme.md のブロックが、生成器の出力と一致する", () => {
    expect(readFileSync(resolve(THEME_CSS_PATH), "utf-8")).toBe(theme);
    const doc = readFileSync(resolve(THEME_DOC_PATH), "utf-8");
    expect(doc).toContain(renderThemeDocBlock(theme));
    expect(injectThemeDocBlock(doc, renderThemeDocBlock(theme))).toBe(doc);
  });

  test("文書のアンカーが無い・2 組あるときは、書き換えずに止まる", () => {
    const block = renderThemeDocBlock(theme);
    expect(() => injectThemeDocBlock("# 見出し\n\n本文\n", block)).toThrow(/アンカーがありません/);
    expect(() => injectThemeDocBlock(`${THEME_END}\n${THEME_BEGIN}\n`, block)).toThrow(
      /アンカーがありません/
    );
    const twice = `${THEME_BEGIN}\n${THEME_END}\n\n${THEME_BEGIN}\n${THEME_END}\n`;
    expect(() => injectThemeDocBlock(twice, block)).toThrow(/2 組以上/);

    // アンカーの外は 1 文字も変えない
    const doc = `前\n${THEME_BEGIN}\n古い中身\n${THEME_END}\n後ろ\n`;
    expect(injectThemeDocBlock(doc, block)).toBe(`前\n${block}\n後ろ\n`);
  });

  test("tokens が標準色に Tailwind CSS 3 と違う値を言うと、生成が止まる", () => {
    const conflicting = structuredClone(tokens);
    // red-600 は Tailwind CSS 3 で #dc2626。CDN の見本はその値で描くので、
    // tokens だけ別の値を言うと、見本とテーマで色が分かれる
    conflicting.color.semantic.light["bg-page"] = {
      value: "#ff0000",
      tailwind: "bg-red-600",
      cssVar: "--bg-page",
    };
    expect(() => buildTailwind4Theme(conflicting)).toThrow(
      /標準色 red-600 の値が Tailwind CSS 3 と違います: #ff0000（color\.semantic\.light\.bg-page）/
    );

    // 正しい値なら通る（同じ形のトークンを足すだけでは止まらない）
    const same = structuredClone(tokens);
    same.color.semantic.light["bg-page"] = {
      value: "#DC2626",
      tailwind: "bg-red-600",
      cssVar: "--bg-page",
    };
    expect(buildTailwind4Theme(same)).toBe(theme);
  });

  test("tokens が表に無い色相の標準色を使うと、生成が止まる", () => {
    const unknown = structuredClone(tokens);
    unknown.color.semantic.light["bg-page"] = {
      value: "#0ea5e9",
      tailwind: "bg-sky-500",
      cssVar: "--bg-page",
    };
    expect(() => buildTailwind4Theme(unknown)).toThrow(/標準色 sky-500.*TAILWIND3_COLORS にありません/);
  });

  test("tokens が Tailwind CSS 4 で増えた色相を使うと、生成が止まる", () => {
    const tw4only = structuredClone(tokens);
    tw4only.color.semantic.light["bg-page"] = {
      value: "#f9fbfb",
      tailwind: "bg-mist-50",
      cssVar: "--bg-page",
    };
    expect(() => buildTailwind4Theme(tw4only)).toThrow(/標準色 mist-50.*Tailwind CSS 4 で増えた色相/);
  });
});

// ---------------------------------------------------------------------------
// ダークモード（foundations/theme.md に手で書いた CSS）
// ---------------------------------------------------------------------------

test.describe("文書のダークモードの CSS", () => {
  const css = postcss.parse(darkModeSample().css);
  /** 空白の違いを消す。書式を整えただけでは落とさない */
  const compact = (value: string): string => value.replace(/\s+/g, "");
  /** 色の書き方をそろえる。#FFF も #ffffff も同じ色 */
  const color = (value: string): string =>
    compact(value).toLowerCase().replace(/#([0-9a-f])([0-9a-f])([0-9a-f])(?![0-9a-f])/g, "#$1$1$2$2$3$3");

  test("変数の名前と、明るい色・暗い色が、tokens のセマンティックカラーと同じ", () => {
    const { light, dark } = tokens.color.semantic;
    const expected = Object.keys(light).map((name) => [
      light[name].cssVar,
      color(`light-dark(${light[name].value}, ${dark[name].value})`),
    ]);

    const written: Record<string, string> = {};
    const selectors = new Set<string>();
    css.walkRules((rule) =>
      rule.walkDecls(/^--/, (decl) => {
        written[decl.prop] = color(decl.value);
        selectors.add(rule.selector);
      })
    );
    expect(written).toEqual(Object.fromEntries(expected));
    // 一部の変数だけを data-theme の中などへ移すと、属性が無い画面で色が消える
    expect([...selectors]).toHaveLength(1);
  });

  test("@theme の色名は、同じ名前の変数を指す。body だけは、本文の色を指す", () => {
    const names = ["bg-page", "bg-surface", "text-heading", "text-default", "text-muted", "border-default"];
    const written: Record<string, string> = {};
    css.walkAtRules("theme", (block) =>
      block.walkDecls((decl) => {
        written[decl.prop] = compact(decl.value);
      })
    );
    expect(written).toEqual({
      ...Object.fromEntries(names.map((name) => [`--color-${name}`, `var(--${name})`])),
      "--color-body": "var(--text-default)",
    });
  });
});
