import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { lintCssTokens } from "../src/web/css-tokens.js";

const theme = { file: "base.css", css: "@theme { --space: .75rem; --ink: #31264c; --red-channel: 49; --size: 1rem }" };
const alias = { file: "palette.css", css: ".reader { --accent: var(--ink) }" };
const check = (css: string) =>
  lintCssTokens({ themes: [alias, theme], components: [{ file: "article.css", css }] });

test("テーマの定義、別ファイルの別名、トークンを使った合成、線幅は許可する", () => {
  expect(check(`
    /* .unused { color: #fff; margin: 10px } */
    @media (max-width: 640px) {
      .article {
        --local-gap: var(--space);
        margin-inline: auto;
        padding: 0 calc(var(--local-gap) * 2);
        font-size: var(--size);
        border: 1px solid var(--accent, var(--ink));
        border-spacing: var(--space) 0; -webkit-box-shadow: 0 1px 2px var(--ink);
        border-top: thin solid currentColor;
        border-radius: 50%;
        background: url("icon-12px.svg#abc") no-repeat transparent;
        background-color: color-mix(in srgb, var(--accent) 20%, transparent);
        outline: auto; color: inherit; padding-inline-start: 1em;
        content: "var(--absent) #abc 16px red";
      }
    }
  `).violations).toEqual([]);
});

test("部品の宣言内の直書きを検出し、宣言単位で位置を返す", () => {
  for (const declaration of [
    "color: #12345", "margin-block-start: 12px", "--local-gap: 16px", "color: rebeccapurple",
    "column-gap: var(--space, .75rem)", "padding: 0 calc(-1rem + 5%)",
    "border-radius: 4px", "font-size: clamp(1rem, 2vw, 2rem)",
    "font-weight: 700", "font: 600 1rem sans-serif", "font-family: 'Example'",
    "color: var(--ink, #fff)", "background: rgb(1 2 3 / 40%)",
    "border: 1px solid #ccc", "border-inline-start: 1px solid red",
    "grid-row-gap: 8px", "filter: drop-shadow(0 0 2px #fff)",
    "border: blue solid thin", "background-image: linear-gradient(red, var(--ink))",
    "padding: var(--space, calc(1px + var(--size)))", "margin: 2PX !important",
    "border-spacing: 0 8px", "-webkit-margin-start: 8px", "-webkit-box-shadow: 0 1px 2px black",
    "-webkit-border-start: 1px solid red",
  ]) {
    const result = check(`@media (min-width: 40rem) {\n.x { ${declaration} }\n}`);
    expect(result.passed, declaration).toBe(false);
    expect(result.violations, declaration).toEqual([
      expect.objectContaining({ file: "article.css", line: 2, column: 6, kind: "literal" }),
    ]);
  }
  expect(check("@keyframes blink { from { fill: #febc11 } }").violations).toHaveLength(1);
  // 色のプロパティでなくても、グラデーションの中の色名は直書きになる。
  for (const value of ["linear-gradient(black, transparent)", "url(a.svg), radial-gradient(circle, White, transparent)"]) {
    expect(check(`.x { mask: ${value} }`).violations.map(v => v.kind), value).toEqual(["literal"]);
  }
  expect(check(".x { mask-image: linear-gradient(currentColor, transparent) }").passed).toBe(true);
});

test("空白を省いた16進色も報告し、URL・文字列・コメントや色でない名前は対象にしない", () => {
  // 語や数値の直後に続く # は、空白がなくても色の始まりになる。
  for (const decl of [
    "border: 1px solid#fff", "box-shadow: 0 0 4px#0008", "text-shadow: 0 1px 0#A1B2C3",
    "background: linear-gradient(90deg, var(--ink) 0%, 50%#fff)", "mask: linear-gradient(0%#fff, transparent)",
    "color: rgb(from#fff r g b)",
  ]) expect(check(`.x { ${decl} }`).violations.map(v => v.kind), decl).toEqual(["literal"]);
  for (const decl of [
    "background: url(a.svg#fff)", "mask: url(a.svg#fff) no-repeat", 'content: "1px solid#fff"',
    "border: 1px solid/* solid#fff */var(--ink)", "--line: solid /* solid#fff */",
    "composes: text-\\#fff from './parts.css'", "--target: menu#cafeteria",
  ]) expect(check(`.x { ${decl} }`).violations, decl).toEqual([]);
});

test("テーマと部品をまたいで変数を照合し、代替値にある未定義名も報告する", () => {
  const { violations } = lintCssTokens({
    themes: [{ file: "theme.css", css: ":root { --background: var(--Missing); --a: #fff }" }],
    components: [
      { file: "first.css", css: ".a { color: var(--later); gap: var(--a, var(--typo)) }" },
      { file: "last.css", css: ".b { --later: var(--a); color: var(--A) }" },
    ],
  });
  expect(violations.map(v => [v.file, v.kind, v.token])).toEqual([
    ["theme.css", "undefined", "--Missing"],
    ["first.css", "undefined", "--typo"],
    ["last.css", "undefined", "--A"],
  ]);
});

test("1ファイルでも空の部品や指定漏れの @import があれば合格にしない", () => {
  const first = { file: "styles/page.css", css: ".page { color: inherit }" };
  const second = { file: "parts.css", css: ".item { gap: 12px }" };
  expect(() => lintCssTokens({ components: [first, { ...second, css: "/* empty */" }] })).toThrow(/parts\.css/);
  const index = { file: "styles/index.css", css: '@import "../parts.css";' };
  const page = { ...first, css: `@import "./index.css"; ${first.css}` };
  expect(lintCssTokens({ components: [page, index, second] }).violations.map(v => v.file)).toEqual(["parts.css"]);
  expect(() => lintCssTokens({ components: [{ ...index, css: '@import "./index.css";' }] })).toThrow();
  // 読み込み順を決める文は @import と並べられる。宣言のないルールは、@import があっても検査したことにしない。
  const ordered = { ...index, css: `@charset "utf-8"; /* 順序 */ @layer base, items; ${index.css}` };
  expect(lintCssTokens({ components: [ordered, second] }).violations.map(v => v.file)).toEqual(["parts.css"]);
  const applied = { ...index, css: `${index.css} .page { @apply p-4 }` };
  expect(() => lintCssTokens({ components: [applied, second] })).toThrow(/index\.css/);
  for (const path of ['"../parts.css"', "url(../parts.css)", 'url("../parts.css") layer(items)']) {
    const page = { ...first, css: `@import ${path}; ${first.css}` };
    expect(() => lintCssTokens({ components: [page] })).toThrow(/parts\.css/);
    expect(lintCssTokens({ components: [page, second] }).violations.map(v => v.file)).toEqual(["parts.css"]);
  }
});

test("色や文字サイズをトークンから計算でき、アルファだけが変数の色は直書き", () => {
  expect(check(`
    @font-face { font-family: "Example"; font-weight: 400; src: url(example.woff2) }
    .page {
      color: rgb(var(--ink) / .5);
      background-color: rgb(from var(--ink) r g b / .5);
      font-size: calc(var(--size) * 1.25);
      font-size: calc(var(--size)*1.25);
    }
  `).passed).toBe(true);
  for (const decl of [
    "color: rgb(0 0 0 / var(--space))", "color: rgb(var(--ink, 0 0 0) / .5)",
    "font-size: calc(var(--size) + 1rem)", "font-size: calc(var(--size, 14px) * 2)",
  ]) expect(check(`.page { ${decl} }`).violations.map(v => v.kind), decl).toEqual(["literal"]);
  expect(check('@property --gap { syntax: "<length>"; inherits: true; initial-value: 12px }')
    .violations.map(v => v.kind)).toEqual(["literal"]);
});

test("相対色は元の成分とトークンを許可し、成分の直書きを見逃さない", () => {
  for (const color of [
    "rgb(from var(--ink) r g b / .5)", "rgb(from var(--ink) r calc(g * .8) b)",
    "oklch(from var(--ink) l c h / alpha)", "color(from var(--ink) srgb r g b)",
    "rgb(from var(--ink) var(--red-channel) g b)",
    "rgb(from currentColor r g b / .5)", "rgb(from CanvasText r g b / .5)",
  ]) expect(check(`.x { color: ${color} }`).violations, color).toEqual([]);
  for (const color of [
    "rgb(from var(--ink) 255 0 0)", "rgb(from var(--ink) r 100% b)", "rgb(from var(--ink) calc(255) g b)",
    "oklch(from var(--ink) 0.5 0.2 40 / .8)", "color(from var(--ink) srgb 1 0 0)",
    "rgb(from currentColor 255 0 0)", "rgb(from Red r g b)", "rgb(from #fff r g b)",
  ]) expect(check(`.x { color: ${color} }`).violations.map(v => v.kind), color).toEqual(["literal"]);
  // 色名を調べないプロパティでも、元の色の直書きは関数の中で見つける。
  expect(check(".x { caret: rgb(from red r g b / .5) bar }").passed).toBe(false);
  expect(check(".x { --red: 255; color: rgb(from var(--ink) var(--red) g b) }")
    .violations.map(v => v.property)).toEqual(["--red"]);
});

test("数式の倍率は別名と入れ子を許し、フォントの直書きは区別する", () => {
  expect(check(`.x {
    --ratio: 1.25; --scale: var(--ratio); --step: var(--ratio, 1); --third: calc(4 / 3);
    font-size: calc(var(--size) * var(--scale));
    font-size: clamp(var(--space), calc(var(--size) * 1.25), var(--size));
    font-size: calc((var(--size) * var(--scale)));
    font-size: min(var(--size)*var(--scale), var(--space));
    font-size: calc(var(--size) * var(--scale, 1));
    font-size: calc(var(--size) * var(--step)); font-size: calc(var(--size) * var(--third));
  }`).violations).toEqual([]);
  expect(check(`.x {
    --value: 700; --alias: var(--value);
    font-size: calc(var(--size) * var(--alias));
    font-weight: var(--alias);
  }`).violations.map(v => v.property)).toEqual(["--value"]);
  for (const decl of [
    "padding: max(1rem*2, 5%)", "gap: min(2*4px, 20%)",
    "font-size: clamp(var(--space), calc(2 * 1rem), var(--size))",
    "font-size: calc(var(--size) * var(--scale)); --scale: 12px",
    "font-size: max(var(--size), var(--min)); --min: 1.25em",
    "font-size: calc(var(--size) * var(--red-channel, 1.25em))", "font-size: var(--size, 1)",
  ]) expect(check(`.x { ${decl} }`).violations.map(v => v.kind), decl).toEqual(["literal"]);
});

test("部品内の別名をたどり、フォントと色成分の直書きを定義元で報告する", () => {
  const result = lintCssTokens({
    themes: [theme],
    components: [
      { file: "use.css", css: `
        .label {
          --alias: var(--w);
          font-weight: var(--alias);
          font-family: var(--family);
          color: rgba(var(--channels), .5);
          background: rgb(var(--channels) / 50%);
        }
      ` },
      { file: "local.css", css: `.label {
        --w: 700;
        --family: Arial;
        --channels: 255 0 0;
        --opacity: .5;
        opacity: var(--opacity);
      }` },
    ],
  });
  expect(result.violations.map(v => [v.file, v.line, v.property, v.kind, v.token]).sort()).toEqual([
    ["local.css", 2, "--w", "literal", "700"],
    ["local.css", 3, "--family", "literal", "Arial"],
    ["local.css", 4, "--channels", "literal", "255 0 0"],
  ]);
  expect(check(".x { --w: 700; font-weight: var(--size, var(--w)) }").passed).toBe(false);
  expect(check(".x { --a: var(--b); --b: var(--a); font-weight: var(--a) }").violations).toEqual([]);
  // 上書きのために空けておいた変数は、値を直書きしたことにならない。
  expect(check(".x { --face: ; font-family: var(--face) }").violations).toEqual([]);
});

test("フォント一括指定と色のカンマ記法はトークンを組み合わせて使える", () => {
  const styles = { file: "tokens.css", css: `:root {
    --w: 600; --s: 1rem; --lh: 1.5; --f: Arial; --rgb: 10, 20, 30;
    --r: 10; --g: 20; --b: 30;
  }` };
  const lint = (declaration: string) => lintCssTokens({
    themes: [styles],
    components: [{ file: "card.css", css: `.card {
      --weight: var(--w); --local: var(--rgb);
      ${declaration}
    }` }],
  });
  for (const decl of [
    "font: var(--weight) var(--s)/var(--lh) var(--f)",
    "font-family: var(--f), var(--f)",
    "color: rgba(var(--local), .5)",
    "color: rgba(var(--r), var(--g), var(--b), 35%)",
    "color: rgb(var(--r), var(--g), var(--b))",
    "color: color(display-p3 var(--local) / .5)", "color: color(var(--local))",
    "--overlay: var(--rgb), .5; color: rgba(var(--overlay))", "--overlay: var(--local) / .5; color: rgb(var(--overlay))",
  ]) expect(lint(decl).violations, decl).toEqual([]);
  for (const decl of [
    "font: 700 var(--s)/var(--lh) var(--f)", "font: var(--w) var(--s)/var(--lh) Arial",
    "font: italic var(--w) var(--s)/var(--lh) var(--f)", "font: var(--w) var(--s)/1.5 var(--f)",
    "color: rgba(10, 20, 30, .5)", "color: rgb(var(--r), var(--g), 0)", "color: rgb(10, var(--g), var(--b))",
    "color: rgba(var(--local, 255 0 0), .5)",
    "color: color(display-p3 var(--r) 0 0)", "color: color(srgb 1 0 0)",
    "--overlay: 10, 20, 30, .5; color: rgba(var(--overlay))", "--overlay: 10 20 30 / .5; color: rgb(var(--overlay))",
  ]) expect(lint(decl).violations.map(v => v.kind), decl).toEqual(["literal"]);
});

test("色成分はトークンから計算でき、計算の元になる成分の直書きは見逃さない", () => {
  const tokens = { file: "tokens.css", css: ":root { --h: 210; --s: 50%; --l: 40%; --step: 5%; --n: .9 }" };
  const lint = (decl: string) =>
    lintCssTokens({ themes: [tokens], components: [{ file: "card.css", css: `.card { ${decl} }` }] });
  for (const decl of [
    "color: hsl(var(--h) var(--s) calc(var(--l) * .9))", "color: hsl(var(--h), var(--s), calc(var(--l) + var(--step)))",
    "color: hsla(calc(var(--h) - 5deg), calc(var(--s) + 10%), min(var(--l) + 5%, 90%), .5)",
    "--dark: calc(var(--l) - 10%); color: hsl(var(--h) var(--s) var(--dark))",
    "color: hsl(var(--h) var(--s) calc(var(--l) - var(--step, 5%)))",
    "color: hsl(var(--h) var(--s) calc(var(--l) * var(--n)))", "color: hsl(var(--h) var(--s) calc(var(--l, var(--s)) * var(--n, .9)))",
  ]) expect(lint(decl).violations, decl).toEqual([]);
  for (const decl of [
    "color: hsl(var(--h) var(--s) 40%)", "color: hsl(var(--h) var(--s) calc(40% - 5%))",
    "color: hsl(210, 50%, calc(var(--l) + 5%))", "color: hsl(var(--h) var(--s) calc(var(--l, 40%) * .9))",
    "--light: 60%; color: hsl(var(--h) var(--s) calc(var(--light) - 5%))",
    // 変数がどれも代替値に置き換わると、数値だけの計算になる。
    "color: hsl(var(--h) var(--s) calc(var(--l, 40%) * var(--n, .9)))",
    "--light: initial; --scale: initial; color: hsl(var(--h) var(--s) calc(var(--light, 40%) * var(--scale, .9)))",
    "--dark: calc(var(--l, var(--s, 40%)) * var(--n, .9)); color: hsl(var(--h) var(--s) var(--dark))",
  ]) expect(lint(decl).violations.map(v => v.kind), decl).toEqual(["literal"]);
});

test("var() の代替値は、その場所に直接書く値と同じ条件で調べる", () => {
  const tokens = { file: "tokens.css", css: ":root { --w: 600; --s: 1rem; --lh: 1.5; --f: Arial; --ink: #111; --rgb: 1 2 3; --r: 1 }" };
  const lint = (decl: string) =>
    lintCssTokens({ themes: [tokens], components: [{ file: "card.css", css: `.card { ${decl} }` }] });
  for (const decl of [
    "font-size: var(--s, inherit)", "font-size: var(--s, calc(var(--s) * 1.25))",
    "font-size: max(var(--s), var(--s, calc(var(--s) * 1.25)))",
    "--title: var(--s, calc(var(--s) * 1.25)); font-size: var(--title)",
    "font-family: var(--f, var(--f), var(--f))", "font: var(--f, var(--w) var(--s)/var(--lh) var(--f))",
    "color: rgb(var(--rgb, var(--r) var(--r) var(--r)) / .5)", "color: rgb(var(--rgb, var(--rgb) / .5))",
    "color: rgba(var(--rgb, var(--r), var(--r), var(--r), .5))", "color: rgb(var(--rgb, from var(--ink) r g b / .5))",
    "color: rgb(from var(--ink, currentColor) r g b / .5)", "color: rgb(from var(--ink) var(--r, r) g b)",
  ]) expect(lint(decl).violations, decl).toEqual([]);
  for (const decl of [
    "font-size: var(--s, 14px)", "font-size: var(--s, calc(var(--s) + 1rem))", "font-size: var(--s, calc(1 * 2))",
    "--title: var(--s, 1.25em); font-size: var(--title)",
    "font-weight: var(--w, 700)", "font-family: var(--f, var(--f), Arial)", "font: var(--f, var(--w) 1rem var(--f))",
    "color: rgb(var(--rgb, var(--r) 0 0) / .5)", "color: rgb(var(--rgb, 1 2 3 / .5))", "color: rgba(var(--rgb, 1, 2, 3, .5))",
    "color: rgb(from var(--ink, #fff) r g b / .5)", "color: rgb(from var(--ink) var(--r, 255) g b)",
  ]) expect(lint(decl).violations.map(v => v.kind), decl).toEqual(["literal"]);
});

test("別の定義済みトークンを選んだ場合の余白はブラウザで検査する", () => {
  expect(check(".byline { margin-top: var(--size) }").passed).toBe(true);
});

test("CSS構文エラーと入力なしを合格扱いしない", () => {
  expect(() => check(".broken { color: red")).toThrow(/article\.css/);
  expect(() => lintCssTokens({ themes: [], components: [] })).toThrow();
  expect(() => check("/* empty */")).toThrow();
  for (const value of ["var()", "var(space)", "var(--space 10px)"]) {
    expect(() => check(`.article { color: ${value} }`)).toThrow(/article\.css/);
  }
  expect(() => lintCssTokens({ themes: [theme], components: [theme] })).toThrow();
  expect(() => lintCssTokens({ themes: [{file: "wrong.css", css: ".x {color:red}"}], components: [theme] })).toThrow();
});

test("外部から供給する変数名は完全一致、@propertyは定義として扱う", () => {
  const components = [{ file: "app.css", css: `
    @property --fade { syntax: "<number>"; inherits: false; initial-value: 0; }
    .app { opacity: var(--fade); color: CanvasText; padding: var(--external); gap: var(--external2) }
  ` }];
  const result = lintCssTokens({ components, externals: ["--external"] });
  expect(result.violations.map(v => v.token)).toEqual(["--external2"]);
  expect(() => lintCssTokens({ components, externals: ["--*"] })).toThrow();
});

test("CSS CLIは正常、違反、ファイル不足と構文エラーを区別する", ({}, info) => {
  const base = info.outputPath("base.css");
  const app = info.outputPath("app.css");
  const cli = (...args: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", "src/cli/lint-generated.ts", ...args], { encoding: "utf8" });
  const run = (...args: string[]) => cli("--css", ...args);
  writeFileSync(base, theme.css);
  writeFileSync(app, ".a { padding: var(--space); color: var(--runtime) }");
  expect(run("--theme", base, "--external=--runtime", app).status).toBe(0);
  const invalid = run("--theme", base, app);
  expect(invalid.status).toBe(1);
  expect(invalid.stderr).toContain("app.css:1:");
  expect(invalid.stderr).toContain("--runtime");
  for (const args of [["--theme", base], [base, app + ".css"], [app, "file.tsx"],
    ["--hook", app], ["--theme", app, app], ["--unknown", app]]) {
    expect(run(...args).status, args.join(" ")).toBe(2);
  }
  // --css の位置を間違えたとき、CSS を見ないまま既存のマークアップ検査で合格させない。
  expect(cli("docs/icons.html").status).toBe(0);
  for (const args of [["docs/icons.html", "--css", app], ["docs/icons.html", "--theme", base], ["docs/icons.html", "--external=--runtime"]]) {
    expect(cli(...args).status, args.join(" ")).toBe(2);
  }
  writeFileSync(app, '@import "./missing.css"; .item { color: inherit }');
  expect(run(app).status).toBe(2);
  writeFileSync(app, ".one { --w: 700; font-weight: var(--w) }");
  const local = run(app);
  expect(local.status).toBe(1);
  expect(local.stderr).toContain("--w");
  expect(local.stderr).toContain("700");
  writeFileSync(app, ".invalid {");
  expect(run(app).status).toBe(2);
});
