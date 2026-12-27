/**
 * 状態の色（成功・警告・エラー）が、文書と手本のページで、トークンのとおりに使われているかの検査。ブラウザは使わない。
 *
 * 2026-07 に赤を 1 段濃くしたとき、契約と一部の部品・手本は直したが、残りの文書と手本に前の色が残った。
 * 同じことが起きたら気づけるように、次の 3 つを見る。
 * - 色・文字・アイコンの文書の表が、tokens.json と同じ
 * - 文書と手本に、tokens.json から無くなった色が残っていない
 * - 見本と手本で、状態の色の文字と後ろの面の差が 4.5:1 以上。マウスを乗せたときの色も見る
 *
 * 見本の外の説明に書いた色が、文字用かアイコン用かは見ない。推し量ると、正しい説明まで止めてしまう。
 */
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { NodeType, parse, type HTMLElement } from "node-html-parser";
import { buildTailwind4Theme } from "../scripts/design/export-tailwind4-theme.js";
import { codeBlocks, docPaths } from "./support/doc-samples.js";

const read = (path: string): string => readFileSync(path, "utf-8");
const DOCS = ["DESIGN.md", ...docPaths()];
const EXAMPLES = readdirSync("examples")
  .filter((file) => file.endsWith(".html"))
  .map((file) => `examples/${file}`);

type Token = { value: string; tailwind: string };
type Role = "base" | "subtle-light" | "text-light" | "subtle-dark" | "text-dark";
const status: Record<"success" | "warning" | "danger", Record<Role, Token>> = JSON.parse(
  read("design/contracts/tokens.json")
).color.status;
/** 状態の色の色相（emerald・amber・red） */
const HUES = Object.values(status).map(({ base }) => base.tailwind.split("-")[0]);
/** 色の名前（red-600 など）か class（bg-red-600 など）が、状態の色か */
const isStatus = (name: string): boolean => HUES.includes(name.replace(/^(bg|text)-/, "").split("-")[0]);

/** class に書く色の名前（red-600 など）と、その値 */
const COLORS = new Map([
  ["white", "#ffffff"],
  ...[...buildTailwind4Theme().matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]] as const),
]);
const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

test("状態の色: 色・文字・アイコンの文書の表は、tokens.json と同じ", () => {
  /** 1 列目が label で始まる行に書いた状態の色。左から順につなぐ */
  const rowsOf = (path: string, label: string): string[] =>
    read(path)
      .split("\n")
      .filter((line) => line.startsWith("|") && line.slice(1).trimStart().startsWith(label))
      .map((line) => [...line.matchAll(/#[0-9a-f]{6}|`([^`]+)`/gi)].map(([code, cls]) => cls ?? code))
      .map((codes) => codes.filter((code) => code.startsWith("#") || isStatus(code)).join(" "));

  for (const [name, label, english] of [
    ["success", "成功", "Success"],
    ["warning", "警告", "Warning"],
    ["danger", "エラー", "Danger"],
  ] as const) {
    const { base, "subtle-light": subtle, "text-light": text, "subtle-dark": subtleDark, "text-dark": textDark } = status[name];
    for (const [path, row, colors] of [
      ["foundations/color.md", `bg-surface-${name}`, [base.value, `bg-${base.tailwind}`]],
      ["foundations/color.md", `bg-surface-${name}-subtle`, [subtle.value, subtle.tailwind, subtleDark.tailwind]],
      ["foundations/color.md", `text-${name}`, [text.tailwind, textDark.tailwind]],
      ["foundations/color.md", label, [`bg-${base.tailwind}`, text.tailwind]],
      ["foundations/color.md", label, [textDark.tailwind]],
      ["foundations/color.md", label, [subtle.tailwind, text.tailwind, subtleDark.tailwind, textDark.tailwind]],
      ["foundations/color.md", english, [base.tailwind]],
      ["foundations/icons.md", label, [`text-${base.tailwind}`]],
    ] as const) {
      expect.soft(rowsOf(path, row), `${path} の「${row}」の行`).toContain(colors.join(" "));
    }
  }
  // 入力欄のエラー文は白い面に置くので、赤だけは base の色を文字に使う
  const { value, tailwind } = status.danger.base;
  expect.soft(rowsOf("foundations/typography.md", "エラーテキスト"), "foundations/typography.md").toContain(`text-${tailwind} ${value}`);
});

test.describe("状態の色: tokens.json から無くなった色", () => {
  /**
   * 文字・面・枠に使う 500〜700 のうち、tokens.json に無い色（いまは red-500）を、class か CSS の値（#… と rgb(…)）で書いた所。
   * 50〜400 と 800 から先は、枠・閉じるボタン・長い文章などに部品ごとに使うので見ない。
   */
  function goneColors(text: string): string[] {
    const tokens = JSON.stringify(status);
    // --color-red-500 や --color-primary-500 のように、番号の付いたパレットの定義は、色を並べるだけなので見ない
    const body = text.replace(/--color-[\w-]+-\d+:\s*#[0-9a-f]{6};/gi, "");
    return [...COLORS]
      .filter(([name]) => isStatus(name) && /-[567]00$/.test(name) && !tokens.includes(name))
      .flatMap(([name, value]) => [
        ...body.matchAll(new RegExp(`[a-z]+-${name}(?!\\d)|${value}|rgba?\\(\\s*${rgb(value).join("[,\\s]+")}\\b`, "gi")),
      ])
      .map(([code]) => code);
  }

  test("文書と手本に残っていない", () => {
    expect(
      [...DOCS, ...EXAMPLES].flatMap((path) => goneColors(read(path)).map((code) => `${path}: ${code}`)),
      "tokens.json の色に合わせる。経緯などで色の名前だけを書くなら、bg-red-500 ではなく red-500 と書く"
    ).toEqual([]);
  });

  test("class と CSS の値を見つける", () => {
    for (const code of ["ring-red-500/50", "#EF4444", "rgba(239, 68, 68, 0.3)", "rgb( 239 68 68 / 30% )", "--color-error: #ef4444;"]) {
      expect(goneColors(code), code).toHaveLength(1);
    }
  });

  test("いまの色・名前だけの説明・パレットの定義は止めない", () => {
    const now = `bg-${status.danger.base.tailwind}`;
    for (const code of [now, "赤を red-500 から 1 段濃くした", "--color-red-500: #ef4444;", "--color-primary-500: #ef4444;"]) {
      expect(goneColors(code), code).toEqual([]);
    }
  });
});

/** 2 つの色の差（WCAG のコントラスト比） */
function contrast(a: string, b: string): number {
  const [dark, light] = [a, b]
    .map((hex) => {
      const [red, green, blue] = rgb(hex)
        .map((value) => value / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    })
    .sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** el から外側へ順にたどって、prefix で始まる class のうち、残りが isName に合う最初のもの。prefixes は、先に見る順 */
function nearest(el: HTMLElement, prefixes: string[], isName: (name: string) => boolean): string | undefined {
  for (let at: HTMLElement | null = el; at?.getAttribute; at = at.parentNode) {
    const classes = (at.getAttribute("class") ?? "").split(/\s+/);
    const names = prefixes.flatMap((prefix) =>
      classes.filter((cls) => cls.startsWith(prefix)).map((cls) => cls.slice(prefix.length))
    );
    const name = names.find(isName);
    if (name !== undefined) return name;
  }
  return undefined;
}

/** 文字の色。body は、パレットの外にある本文の色 */
const isTextColor = (name: string): boolean => COLORS.has(name) || name === "body";
/** 面の色。red-500/[.12] のように透けた色や、[#…] で書いた色も含める */
const isSurface = (name: string): boolean => COLORS.has(name) || /[/[]/.test(name);
/** 24px 以上の文字 */
const isLarge = (el: HTMLElement): boolean =>
  /^[2-9]xl$/.test(nearest(el, ["text-"], (name) => /^(xs|sm|base|lg|[2-9]?xl)$/.test(name)) ?? "");

/**
 * 状態の色の文字のうち、後ろの面との差が 4.5:1 に届かないもの。「文字: 文字の色 / 面の色」の形で返す。
 * 見るのは、class に名前で書いた色だけ。面は、いちばん近い親の bg-* を使い、無ければ白とする。
 * アイコンと 24px 以上の文字は、3:1 でよいので見ない。押せないボタンの文字も、決まりの対象外なので見ない。
 */
function thinTexts(html: string): string[] {
  const texts = parse(html)
    .querySelectorAll("*")
    .filter((el) => el.childNodes.some((node) => node.nodeType === NodeType.TEXT_NODE && node.text.trim() !== ""))
    .filter((el) => !el.closest("svg") && !el.closest("[disabled]") && !isLarge(el));
  const found = texts.flatMap((el) =>
    [[""], ["hover:", ""]].flatMap((variants) => {
      const text = nearest(el, variants.map((variant) => `${variant}text-`), isTextColor) ?? "body";
      const surface = nearest(el, variants.map((variant) => `${variant}bg-`), isSurface) ?? "white";
      // 透けた面は、下にあるもので濃さが変わるので見ない
      if (!isStatus(text) || !COLORS.has(surface)) return [];
      return contrast(COLORS.get(text)!, COLORS.get(surface)!) < 4.5 ? [`${el.text.trim()}: ${text} / ${surface}`] : [];
    })
  );
  return [...new Set(found)];
}

test.describe("状態の色: 見本と手本の文字の濃さ", () => {
  test("4.5:1 に届かない文字が 1 つも無い", () => {
    const samples = [
      ...DOCS.flatMap((path) =>
        codeBlocks(read(path))
          .filter(({ lang }) => lang === "html")
          .map(({ line, code }) => ({ place: `${path}:${line}`, html: code }))
      ),
      ...EXAMPLES.map((path) => ({ place: path, html: read(path) })),
    ];
    const thin = samples.flatMap(({ place, html }) => thinTexts(html).map((text) => `${place} ${text}`));
    expect(samples.length).toBeGreaterThan(150);
    expect(thin, "tokens.json の文字の色に合わせる。わざと悪い見本を載せるなら、```html ではなく ```text に書く").toEqual([]);
  });

  /** [書いたもの, HTML, 見つかる文字] */
  const cases: [string, string, string[]][] = [
    ["白い面に置いた、薄い成功の文字", '<p class="text-emerald-600">完了</p>', ["完了: emerald-600 / white"]],
    ["薄い赤の面に置いた、白い面用の赤", '<div class="bg-red-50"><b class="text-red-600">3</b></div>', ["3: red-600 / red-50"]],
    ["色を親に付けた文字", '<label class="text-red-500">名前 <span>必須</span></label>', ["名前 必須: red-500 / white", "必須: red-500 / white"]],
    ["マウスを乗せると、面が薄い赤になる文字", '<button class="text-red-600 hover:bg-red-50">削除</button>', ["削除: red-600 / red-50"]],

    ["白い面に置いた、エラーの文字", '<p class="text-red-600">入力してください</p>', []],
    ["薄い赤の面に置いた、濃い赤の文字", '<button class="text-red-700 hover:bg-red-50">削除</button>', []],
    ["アイコンと、本文の色に戻した文字", '<p class="text-amber-600"><svg><title>注意</title></svg><b class="text-body">注意</b></p>', []],
    ["透けた面に置いた文字", '<p class="bg-slate-900/80 text-red-300">通信が切れました</p>', []],
    ["24px の数字", '<p class="text-2xl text-emerald-600">98%</p>', []],
    ["押せないボタン", '<button class="text-red-500" disabled>削除</button>', []],
  ];

  for (const [name, html, texts] of cases) {
    test(`${texts.length > 0 ? "見つける" : "止めない"}: ${name}`, () => {
      expect(thinTexts(html)).toEqual(texts);
    });
  }
});
