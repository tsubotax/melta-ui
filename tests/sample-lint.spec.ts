/**
 * 文書の HTML の見本が、Melta の lint に違反していないかの検査。ブラウザは使わない。
 *
 * components/*.md などの「Tailwind サンプル」は、人と AI がそのまま写して使う。
 * 違反が残っていると、写した画面は必ず lint で止まる。
 * ここでは、その見本を MCP の check_html・lint CLI・hook と同じ lint() に通し、
 * error も warn も 1 件も無いことを確かめる。
 *
 * 加えて、押せる範囲を広げる class が契約のとおりにそろい、ボタンに type があるかを見る。
 * lint() は after:h-11 があるかどうかだけを見る。relative が抜けると、離れた場所のクリックを奪う。
 *
 * 落ちたときは、見本のほうを直す。
 * わざと悪い例を載せるときは、```html ではなく ```text に書く。検査の対象から外れる。
 *
 * DESIGN.md の早見表（Quick Reference）は見ない。決まった形式が無く、言い回しを変えただけで
 * 正しい行を止めてしまう。早見表のボタンの行を変えるときは、人が契約と見比べる。
 */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "node-html-parser";
import { lint } from "../src/utils/lint.js";
import { buttonsWithoutType, codeBlocks, docPaths, type CodeBlock } from "./support/doc-samples.js";

/** npm でも配り、AI が最初に読む文書。HTML の見本も載っている */
const GUIDE = "DESIGN.md";
const paths = [GUIDE, ...docPaths()];
const read = (path: string): string => readFileSync(path, "utf-8");

/** 文書の HTML のコードブロック */
const htmlSamples = (blocks: CodeBlock[]): CodeBlock[] => blocks.filter((block) => block.lang === "html");

/** コードブロックの開始行に、ボタンまでの行数を足す。 */
function untypedButtonLines(markdown: string): number[] {
  return htmlSamples(codeBlocks(markdown)).flatMap(({ code, line }) =>
    buttonsWithoutType(parse(code)).map((button) => line + code.slice(0, button.range[0]).split("\n").length)
  );
}

test.describe("文書の見本: button の type", () => {
  test("部品、パターン、基礎の HTML の見本で type を明示する", () => {
    const missing = docPaths().flatMap((path) => untypedButtonLines(read(path)).map((line) => `${path}:${line}`));
    expect(missing).toEqual([]);
  });

  test("type の省略と空の値を見つける。data-type は代わりにならない", () => {
    const doc = [
      "```html",
      "<button>追加</button>",
      '<button type="">保存</button>',
      '<button data-type="button">次</button>',
      "```",
    ];
    expect(untypedButtonLines(doc.join("\n"))).toEqual([2, 3, 4]);
  });

  test("明示した送信・リセット・通常のボタンと、text の例は通す", () => {
    const doc = [
      "```html",
      '<button type="submit">送信</button>',
      '<button type="reset">リセット</button>',
      '<button\n  type="button">戻る</button>',
      "```",
      "```text",
      "<button>省略した例</button>",
      "```",
    ];
    expect(untypedButtonLines(doc.join("\n"))).toEqual([]);
  });
});

/** 残してよい <style>。DESIGN.md の CDN の雛形は、本文と見出しの行間・字間を <style> 1 つで決める */
const isCdnTemplate = (path: string, code: string): boolean =>
  path === GUIDE && code.includes("https://cdn.tailwindcss.com") && code.split("<style").length === 2;

/** 押せる範囲を縦 44px に広げる class。契約（button の medium）に書いてあるものを読む */
const EXPANSION: string[] = JSON.parse(read("design/contracts/components/button.contract.json"))
  .sizes.medium.tailwind.split(" ")
  .filter((cls: string) => cls === "relative" || cls.startsWith("after:"));
const INCOMPLETE = "押せる範囲を広げる class が足りない";
const UNREAD = "検査が読めない書き方の見本";

/** 文書の見本にある問題を、場所つきで返す */
function problemsIn(path: string, markdown = read(path)) {
  const blocks = codeBlocks(markdown);
  const inBlock = (n: number) => blocks.some(({ line, code }) => n >= line && n <= line + code.split("\n").length);
  // 引用の中（> ```html）や ~~~html は codeBlocks() が読まない。黙って通さずに知らせる
  const unread = markdown.split("\n").flatMap((text, index) => {
    const isSample = /^[\s>*+-]*(?:`{3,}|~{3,})\s*html\b[^`]*$/i.test(text) && !inBlock(index + 1);
    return isSample ? [{ place: `${path}:${index + 1}`, rule: UNREAD, detail: text.trim() }] : [];
  });
  const problems = htmlSamples(blocks).flatMap(({ line, code }) => {
    const violations = lint(code)
      .violations.filter(({ ruleId }) => !(ruleId === "PHILOSOPHY_NO_STYLE_BLOCK" && isCdnTemplate(path, code)))
      .map(({ ruleId, token }) => ({ rule: ruleId, detail: token }));
    const incomplete = parse(code)
      .querySelectorAll("[class]")
      .map((el) => (el.getAttribute("class") ?? "").split(/\s+/))
      .filter((classes) => classes.includes("after:h-11"))
      .map((classes) => EXPANSION.filter((cls) => !classes.includes(cls)).join(" "))
      .filter((missing) => missing !== "")
      .map((missing) => ({ rule: INCOMPLETE, detail: missing }));
    return [...violations, ...incomplete].map((problem) => ({ place: `${path}:${line}`, ...problem }));
  });
  return [...problems, ...unread];
}

test.describe("文書の見本: lint", () => {
  test("違反が 1 件も無い", () => {
    expect(paths.flatMap((path) => problemsIn(path))).toEqual([]);
  });

  test("検査の対象を読めている", () => {
    expect(paths.flatMap((path) => htmlSamples(codeBlocks(read(path)))).length).toBeGreaterThan(100);
  });
});

test.describe("文書の見本: lint の検査の対照", () => {
  const html = (code: string): string => "```html\n" + code + "\n```";
  const button = (classes: string, attributes = ""): string =>
    html(`<button type="button"${attributes} class="${classes}">保存</button>`);
  const cdn = '<script src="https://cdn.tailwindcss.com"></script>\n<style>body { line-height: 2; }</style>';

  /** [書いたもの, 文書, Markdown, 見つかるルール] */
  const cases: [string, string, string, string[]][] = [
    ["押せる範囲を広げていないボタン", "a.md", button("h-10 px-4"), ["BTN_MIN_TAP_TARGET"]],
    [
      "押せる範囲を広げる class から、relative だけが抜けたボタン",
      "a.md",
      button(`h-10 px-4 ${EXPANSION.filter((cls) => cls !== "relative").join(" ")}`),
      [INCOMPLETE],
    ],
    ["aria-disabled の無い、押せないボタン", "a.md", button("h-12 px-6", " disabled"), ["A11Y_DISABLED_REQUIRES_ARIA"]],
    ["青を直に指定したボタン", "a.md", button("h-12 px-6 bg-blue-700"), ["COLOR_NO_BLUE_BG"]],
    ["引用の中に書いた見本", "a.md", button("h-12 px-6").replace(/^/gm, "> "), [UNREAD]],
    ["CDN の雛形に足した、2 つ目の <style>", GUIDE, html(`${cdn}\n<style></style>`), ["PHILOSOPHY_NO_STYLE_BLOCK"]],
    ["ほかの文書に書いた <style>", "a.md", html(cdn), ["PHILOSOPHY_NO_STYLE_BLOCK"]],

    ["押せる範囲を広げたボタン", "a.md", button(`h-10 px-4 ${EXPANSION.join(" ")}`), []],
    ["高さを min-h-11 で確保したボタンと、48px のボタン", "a.md", button("min-h-11 px-3") + "\n" + button("h-12 px-6"), []],
    ["アイコンだけのボタン", "a.md", html('<button type="button" aria-label="閉じる" class="w-10 h-10"><svg></svg></button>'), []],
    ["class を省略した抜粋", "a.md", html('<button class="..." aria-label="ページ 4">4</button>'), []],
    ["```text に書いた、わざと悪い例", "a.md", button("h-8 bg-blue-500").replace("```html", "```text"), []],
    ["見本の直後に続けた、HTML で始まる文", "a.md", `${button("h-12 px-6")}\n\nHTML の例は、ここまで。`, []],
    ["CDN の雛形の <style>", GUIDE, html(cdn), []],
  ];

  for (const [name, path, markdown, rules] of cases) {
    test(`${rules.length > 0 ? "見つける" : "止めない"}: ${name}`, () => {
      expect(problemsIn(path, markdown).map((problem) => problem.rule)).toEqual(rules);
    });
  }
});
