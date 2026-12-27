/**
 * 契約の見本（htmlSample）と、それを文書から写す生成器（scripts/design/export-samples.ts）の検査。ブラウザは使わない。
 *
 * 契約の見本は、MCP の get_component が AI に渡し、npm でも配る。AI は、この見本だけを見て画面を作る。
 * ここでは、文書の印の付いたコードブロックが、抜けも余りも無く契約に写ることと、
 * 写した見本が 1 つずつ、それだけで使えることを確かめる。
 *
 * 契約と文書が今も同じかどうかは、npm run design:drift の「14. 契約の見本の鮮度」が見る。
 * 見本を開いてボタンを押す検査は、contract-samples-browser.spec.ts にある。
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test, type TestInfo } from "@playwright/test";
import { parse } from "node-html-parser";
import ts from "typescript";
import { checkContractSamples, replaceHtmlSample, samplesFromDoc } from "../scripts/design/export-samples.js";
import { buildTailwind4Theme } from "../scripts/design/export-tailwind4-theme.js";
import { lint } from "../src/utils/lint.js";
import { contractSamples } from "./support/contract-samples.js";
import { codeBlocks, missingFunctions, parseDocSample, replaceOnce } from "./support/doc-samples.js";
import { classesIn, createTailwind4Compiler } from "./support/tailwind4-compile.js";

/** Markdown のコードブロックを作る */
const block = (info: string, code: string): string => `\`\`\`${info}\n${code}\n\`\`\``;

test.describe("文書の見本を契約へ写す", () => {
  test("種類の無い見本: HTML を文書の順につなぎ、JavaScript は 1 つの <script> にまとめて最後に置く", () => {
    const markdown = [
      block("javascript contract", "function a() {}"),
      block("html contract", "<p>1</p>"),
      block("html", "<p>写さない</p>"),
      block("js contract", "function b() {}"),
      block("html contract", "<p>2</p>"),
    ].join("\n\n");

    expect(samplesFromDoc(markdown, "a.md", "").sample).toBe(
      "<p>1</p>\n\n<p>2</p>\n\n<script>\nfunction a() {}\n\nfunction b() {}\n</script>"
    );
  });

  test("種類ごとの見本: 同じ JavaScript を、いくつかの種類で共用できる", () => {
    const markdown = [
      block("javascript contract=x,y", "function shared() {}"),
      block("html contract=y", "<p>y</p>"),
      block("html contract=x", "<p>x</p>"),
      block("html contract=z", "<p>z</p>"),
    ].join("\n");

    expect(samplesFromDoc(markdown, "a.md", { x: "", y: "", z: "" })).toEqual({
      sample: {
        x: "<p>x</p>\n\n<script>\nfunction shared() {}\n</script>",
        y: "<p>y</p>\n\n<script>\nfunction shared() {}\n</script>",
        z: "<p>z</p>",
      },
      errors: [],
    });
  });

  test("改行が CRLF の文書も、同じ見本になる", () => {
    const markdown = block("html contract", "<p>1</p>\n<p>2</p>");
    expect(samplesFromDoc(markdown.replace(/\n/g, "\r\n"), "a.md", "").sample).toBe("<p>1</p>\n<p>2</p>");
  });

  const sample = block("html contract", "<p>1</p>");
  const VARIANTS = { x: "", y: "" };

  /** [名前, 文書に足すもの, いまの htmlSample, エラーの文に入る言葉] */
  const stops: Array<[string, string, string | Record<string, string> | undefined, string]> = [
    ["印の付いた HTML が無い", block("html", "<p>1</p>"), "", "「html contract」の印の付いたコードブロックがありません"],
    ["種類の 1 つに HTML が無い", block("html contract=x", "<p>x</p>"), VARIANTS, "「html contract=y」の印の付いた"],
    ["JavaScript だけに印がある", block("js contract", "a()"), "", "「html contract」の印の付いた"],
    ["契約に無い種類の名前", `${sample}\n${block("html contract=x", "<p>x</p>")}`, "", "種類の名前は付けない"],
    ["種類の名前の書き間違い", block("html contract=x,z", "<p>x</p>"), VARIANTS, "書ける名前: x, y"],
    ["種類の名前の書き忘れ", sample, VARIANTS, "書ける名前: x, y"],
    ["印の書き間違い", `${sample}\n${block("html contracts", "<p>2</p>")}`, "", "a.md:4 の印「html contracts」が読めません"],
    ["写せない言語への印", `${sample}\n${block("css contract", "p {}")}`, "", "「css contract」が読めません"],
    ["言語の書き忘れ", `${sample}\n${block("contract", "<p>2</p>")}`, "", "「contract」が読めません"],
    ["中身が空", block("html contract", ""), "", "a.md:1 の見本が空です"],
    ["<script> を途中で閉じる JavaScript", `${sample}\n${block("js contract", "a('</script>')")}`, "", "</script があります"],
    ["見本を持たない契約の文書に付いた印", sample, undefined, '"htmlSample": "" を書く'],
  ];
  for (const [name, markdown, current, message] of stops) {
    test(`止める: ${name}`, () => {
      const result = samplesFromDoc(markdown, "a.md", current);
      expect(result.sample).toBeUndefined();
      expect(result.errors.join("\n")).toContain(message);
    });
  }

  for (const info of ['html title="contract の例"', "json:design/contracts/a.contract.json", "css:contract.css", "text"]) {
    test(`止めない: 印の無いコードブロック（${info}）`, () => {
      const markdown = `${sample}\n${block(info, "x")}`;
      expect(samplesFromDoc(markdown, "a.md", "")).toEqual({ sample: "<p>1</p>", errors: [] });
      // 見本を持たない契約の文書でも止めない
      expect(samplesFromDoc(block(info, "x"), "a.md", undefined).errors).toEqual([]);
    });
  }

  test("契約の書式と、見本以外の値は変えない", () => {
    const json = '{\n  "id": "a",\n  "sizes": { "small": { "height": 36 } },\n  "htmlSample": "古い",\n  "rules": []\n}\n';
    expect(replaceHtmlSample(json, '<p class="a">$1</p>\n', "a.json")).toBe(
      json.replace('"古い"', () => String.raw`"<p class=\"a\">$1</p>\n"`)
    );

    const variants = '{ "htmlSample": { "y": "古い y",\n    "x": "古い x" }, "id": "a" }';
    expect(replaceHtmlSample(variants, { x: "新しい x", y: "新しい y" }, "a.json")).toBe(
      variants.replaceAll("古い", "新しい")
    );
  });
});

test.describe("契約と文書を比べる", () => {
  const CONTRACT = "design/contracts/components/a.contract.json";
  const BASE = {
    [CONTRACT]: '{ "docPath": "components/a.md", "htmlSample": "<p>1</p>" }',
    "components/a.md": block("html contract", "<p>1</p>"),
    "components/other.md": block("html", "<p>1</p>"),
  };

  /** 契約 1 つと文書 2 つだけのリポを、テストの出力先に作って比べる。files で中身を差し替える */
  function check(testInfo: TestInfo, files: Record<string, string>): ReturnType<typeof checkContractSamples> {
    const root = testInfo.outputPath("repo");
    for (const [path, text] of Object.entries({ ...BASE, ...files })) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    return checkContractSamples(root);
  }

  test("同じなら、何も言わない", ({}, testInfo) => {
    expect(check(testInfo, {})).toEqual({ total: 1, stale: [], errors: [] });
  });

  test("文書だけを直すと、契約が古いと分かる", ({}, testInfo) => {
    const { stale } = check(testInfo, { "components/a.md": block("html contract", "<p>2</p>") });
    expect(stale).toEqual([{ path: CONTRACT, json: BASE[CONTRACT].replace("<p>1</p>", "<p>2</p>") }]);
  });

  test("契約の見本だけを直すと、文書と違うと分かる", ({}, testInfo) => {
    const { stale } = check(testInfo, { [CONTRACT]: BASE[CONTRACT].replace("<p>1</p>", "<p>手で直した</p>") });
    expect(stale.map(({ path }) => path)).toEqual([CONTRACT]);
  });

  for (const [name, docPath] of [
    ["省いたとき", ""],
    ["./ から書いたとき", '"docPath": "./components/a.md", '],
  ]) {
    test(`契約の docPath を${name}も、同じ文書を見る`, ({}, testInfo) => {
      const contract = BASE[CONTRACT].replace('"docPath": "components/a.md", ', `"id": "a", ${docPath}`);
      expect(check(testInfo, { [CONTRACT]: contract })).toEqual({ total: 1, stale: [], errors: [] });
    });
  }

  test("写せない文書は、場所を付けて知らせる", ({}, testInfo) => {
    const { errors } = check(testInfo, {
      [CONTRACT]: '{ "docPath": "components/none.md", "htmlSample": "" }',
      "components/a.md": "```html contract\n閉じていない",
      "components/other.md": block("html contract", "<p>1</p>"),
    });
    expect(errors).toHaveLength(3);
    expect(errors[0]).toContain("components/none.md");
    expect(errors[1]).toContain("components/a.md: コードブロックが閉じていません");
    expect(errors[2]).toContain("components/other.md:1 の印");
  });
});

test.describe("文書の JavaScript の、印の付け忘れ", () => {
  /** 契約へ写す印の無い、JavaScript のコードブロックの数 */
  const unmarked = (markdown: string): number =>
    codeBlocks(markdown).filter(
      ({ lang, info, code }) => (/^(javascript|js)$/.test(lang) || /<script\b/i.test(code)) && !/\scontract\b/i.test(info)
    ).length;
  const read = (file: string): string => readFileSync(join("components", file), "utf-8");

  test("印の無い JavaScript は、契約の見本に無い部品のものだけ", () => {
    const found = readdirSync("components")
      .map((file): [string, number] => [file, unmarked(read(file))])
      .filter(([, count]) => count > 0);
    // 閉じるボタンつきの Alert と、サイドバーの Drawer は、契約の見本に無いので、処理も写さない。
    // ほかの文書が増えたら、そのコードブロックに印を付ける。写さないものなら、ここに足す
    expect(found).toEqual([["alert.md", 1], ["sidebar.md", 1]]);
  });

  test("対照: Tooltip の JavaScript を 2 つに分けて、片方に印を付け忘れると、見つかる", () => {
    const escape = "document.addEventListener('keydown'";
    const split = replaceOnce(read("tooltip.md"), escape, "```\n\n```javascript\n" + escape);
    expect(unmarked(split)).toBe(1);
  });
});

/** CSS が出ないことが分かっている class。group は印、copied は group-[.copied] の目印、skeleton-pulse は skeleton.md の CSS */
const NO_CSS = new Set(["group", "copied", "skeleton-pulse"]);

/** 同じページにある要素を id で指す属性 */
const ID_ATTRIBUTES = ["for", "aria-controls", "aria-labelledby", "aria-describedby"];

/** 見本の中の <script> と、イベント属性に書かれた文字列を、書かれた場所の式と一緒に返す */
function scriptStrings(scripts: string[]): Array<{ text: string; call: string }> {
  const found: Array<{ text: string; call: string }> = [];
  for (const code of scripts) {
    const source = ts.createSourceFile("sample.js", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const visit = (node: ts.Node): void => {
      if (ts.isStringLiteralLike(node)) {
        found.push({ text: node.text, call: ts.isCallExpression(node.parent) ? node.parent.expression.getText() : "" });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

test.describe("契約の見本は、それだけで使える", () => {
  let hasCss: (cls: string) => boolean;
  test.beforeAll(async () => {
    const compiler = await createTailwind4Compiler(buildTailwind4Theme());
    // 知らない class を足しても、出てくる CSS は変わらない
    let css = compiler.build([]);
    const seen = new Map<string, boolean>();
    hasCss = (cls) => {
      if (!seen.has(cls)) {
        const next = compiler.build([cls]);
        seen.set(cls, next !== css);
        css = next;
      }
      return seen.get(cls)!;
    };
  });

  /** 見本を 1 つだけ写したときに、足りないもの・違反しているもの */
  function problemsIn(html: string): string[] {
    const doc = parseDocSample(block("html", html));
    const root = parse(html);
    const strings = scriptStrings(doc.scripts);

    const functions = missingFunctions(doc).map(({ name }) => `関数が無い: ${name}`);

    const ids = new Set(root.querySelectorAll("[id]").map((el) => el.getAttribute("id")!));
    const refs = [
      ...ID_ATTRIBUTES.flatMap((name) =>
        root.querySelectorAll(`[${name}]`).flatMap((el) => el.getAttribute(name)!.split(/\s+/))
      ),
      ...strings.filter(({ call }) => call.endsWith(".getElementById")).map(({ text }) => text),
    ];
    const missingIds = refs.filter((id) => !ids.has(id)).map((id) => `id が無い: ${id}`);

    const violations = lint(html).violations.map(({ ruleId }) => `lint: ${ruleId}`);

    // type の無いボタンは、フォームの中に写すと、押したときにフォームを送信してしまう
    const untyped = root.querySelectorAll("button").filter((el) => !el.getAttribute("type"));

    // JavaScript の class は、classList に渡すものと、class を 2 つ以上並べた文字列（className に入れるもの）を見る
    const classLists = strings
      .map(({ text, call }) => ({ call, words: text.split(/\s+/).filter(Boolean) }))
      .filter(({ words, call }) => /\.classList\.\w+$/.test(call) || words.filter(hasCss).length >= 2);
    const classes = [...classesIn(html), ...classLists.flatMap(({ words }) => words)];
    const unknown = classes.filter((cls) => !NO_CSS.has(cls) && !hasCss(cls)).map((cls) => `CSS が無い class: ${cls}`);

    return [...new Set([...functions, ...missingIds, ...violations, ...untyped.map(() => "button に type が無い"), ...unknown])];
  }

  const samples = contractSamples();
  const sampleOf = (name: string): string => {
    const hit = samples.find((sample) => sample.name === name);
    if (!hit) throw new Error(`契約の見本 ${name} がありません`);
    return hit.html;
  };

  test("検査の対象になる見本がある", () => {
    expect(samples.length).toBeGreaterThanOrEqual(36);
  });

  for (const { name, html } of samples) {
    test(`${name}: 足りないものも、違反も無い`, () => {
      expect(problemsIn(html)).toEqual([]);
    });
  }

  test("1 枚のページに並べても、id が重ならない", () => {
    const ids = samples.flatMap(({ html }) => parse(html).querySelectorAll("[id]").map((el) => el.getAttribute("id")));
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  // 対照: 見本から 1 か所だけ抜くと、その抜けを見つける
  const controls: Array<[string, () => string, string[]]> = [
    [
      "JavaScript を写し忘れた見本",
      () => sampleOf("accordion").replace(/<script>[\s\S]*<\/script>/, ""),
      ["関数が無い: toggleAccordion"],
    ],
    [
      "印の一方を付け忘れた見本（部品の HTML が無い）",
      () => sampleOf("datepicker").replace(/^[\s\S]*(?=<script>)/, ""),
      ["dp-popup", "dp-trigger", "dp-value", "dp-display", "dp-month-label", "dp-grid", "dp-wrapper"].map(
        (id) => `id が無い: ${id}`
      ),
    ],
    [
      "指す先の id を変えた見本",
      () => replaceOnce(sampleOf("tooltip"), ' id="tooltip-1"', ' id="other"'),
      ["id が無い: tooltip-1"],
    ],
    ["配っていない CSS に頼る見本", () => '<p class="tooltip-top p-4">1</p>', ["CSS が無い class: tooltip-top"]],
    [
      "JavaScript が付ける class の書き間違い",
      () => replaceOnce(sampleOf("datepicker"), "bg-primary-500 text-white hover", "bg-prmary-500 text-white hover"),
      ["CSS が無い class: bg-prmary-500"],
    ],
    [
      "classList に渡す class の書き間違い",
      () => replaceOnce(sampleOf("tooltip"), "classList.add('opacity-100')", "classList.add('opacty-100')"),
      ["CSS が無い class: opacty-100"],
    ],
    [
      "type の無いボタンがある見本",
      () => sampleOf("tabs.underline").replace('<button type="button"', "<button"),
      ["button に type が無い"],
    ],
    ["lint に違反する見本", () => '<button type="button" class="h-10 px-4">保存</button>', ["lint: BTN_MIN_TAP_TARGET"]],
  ];
  for (const [name, html, problems] of controls) {
    test(`対照: ${name}を見つける`, () => {
      expect(problemsIn(html())).toEqual(problems);
    });
  }
});
