/**
 * 文書の見本で、ボタンが呼ぶ関数が同じ文書に書かれているかの検査。ブラウザは使わない。
 *
 * components/*.md などの「Tailwind サンプル」は、人と AI がそのまま写して使う。
 * HTML に onclick="toggleAccordion(this)" と書いてあるのに、その関数が文書のどこにも無いと、
 * 写した画面ではボタンを押しても何も起きない。
 * ここでは、文書ごとに HTML のインラインのイベント属性（onclick など）が呼ぶ関数を集め、
 * 同じ文書の JavaScript に、その名前の定義があることを確かめる。
 *
 * コードは動かさず、構文だけを見る。見ているのは「定義が書かれているか」まで。
 * 定義がページで実際に届くか、関数かどうか、読み込みの途中でエラーにならないかは、
 * 実ブラウザで読み込む sample-handlers-browser.spec.ts が確かめる。
 *
 * 見ていること:
 * - components / patterns / foundations のすべての文書で、呼ばれる関数に定義がある
 * - 検査の道具そのものが、抜けを見つけ、正しい書き方を止めない
 */
import { expect, test } from "@playwright/test";
import {
  browserGlobals,
  calledFunctions,
  codeBlocks,
  docPaths,
  missingFunctions,
  parseDocSample,
  readDocSample,
  replaceOnce,
  type DocSample,
} from "./support/doc-samples.js";

const samples = docPaths().map(readDocSample);
const withHandlers = samples.filter((s) => s.handlers.some((h) => h.calls.length > 0));

/** 定義の無い関数を「名前（何行目からの見本で何回）」の形で並べる */
function describeMissing(sample: DocSample): string[] {
  const places = new Map<string, number[]>();
  for (const m of missingFunctions(sample)) {
    places.set(m.name, [...(places.get(m.name) ?? []), m.handler.line]);
  }
  return [...places].map(([name, lines]) => {
    const where = [...new Set(lines)].map((line) => `${line} 行目から`).join("・");
    return `${name}（${where}の見本で ${lines.length} 回）`;
  });
}

test.describe("文書の見本: ボタンが呼ぶ関数", () => {
  test("検査の対象になる文書がある", () => {
    // 文書の置き場所や書き方が変わって、何も検査しないまま通ることを防ぐ
    expect(samples.length).toBeGreaterThanOrEqual(40);
    expect(withHandlers.map((s) => s.path)).toEqual(
      expect.arrayContaining([
        "components/accordion.md",
        "components/alert.md",
        "components/copy-button.md",
        "components/dropdown.md",
        "components/modal.md",
        "components/sidebar.md",
        "components/tabs.md",
        "components/toast.md",
      ])
    );
  });

  for (const sample of withHandlers) {
    test(`${sample.path}: 呼ばれる関数が、同じ文書の JavaScript に定義されている`, () => {
      expect(describeMissing(sample), `${sample.path} の見本が、文書に無い関数を呼んでいます`).toEqual([]);
    });
  }

  // 対照: 文書から JavaScript を外すと、この検査が実際に落ちる。定義の書き方（function・const など）には頼らない
  for (const [path, names] of [
    ["components/accordion.md", ["toggleAccordion"]],
    ["components/alert.md", ["closeAlert"]],
    ["components/copy-button.md", ["copyText", "copyCode"]],
    ["components/dropdown.md", ["toggleMenu"]],
    ["components/modal.md", ["openModal", "closeModal"]],
    ["components/tabs.md", ["handleTabKeydown", "switchTab", "switchBarTab"]],
    ["components/toast.md", ["closeToast", "showToast"]],
  ] as const) {
    test(`対照: ${path} から JavaScript を外すと、${names.join("・")} が見つからなくなる`, () => {
      const missing = missingFunctions({ ...readDocSample(path), scripts: [] }).map((m) => m.name);
      expect([...new Set(missing)]).toEqual(names);
    });
  }
});

test.describe("検査の道具", () => {
  const doc = (html: string, script = ""): string =>
    ["```html", html, "```", "", "```javascript", script, "```", ""].join("\n");
  const missingNames = (markdown: string): string[] =>
    missingFunctions(parseDocSample(markdown)).map((m) => m.name);

  test("定義の無い関数を見つける", () => {
    expect(missingNames(doc('<button onclick="openThing(this)">開く</button>'))).toEqual(["openThing"]);
  });

  test("JavaScript のコードブロックが無い文書でも見つける", () => {
    const markdown = ["```html", '<button onclick="openThing(this)">開く</button>', "```"].join("\n");
    expect(missingNames(markdown)).toEqual(["openThing"]);
  });

  test("関数宣言・window への代入・var への代入・トップレベルの const は、定義として通す", () => {
    const html = '<button onclick="a(); b(); c(); d(); window.e()">押す</button>';
    const script = [
      "function a() {}",
      "(function() { window.b = function() {}; })();",
      "var c = function() {};",
      "const d = () => {};",
      "globalThis.e = function() {};",
    ].join("\n");
    expect(missingNames(doc(html, script))).toEqual([]);
  });

  test("HTML のコードブロックにある <script> も、定義として通す", () => {
    const markdown = [
      "```html",
      '<button onclick="openThing()">開く</button>',
      "<script>",
      "  function openThing() {}",
      "</script>",
      "```",
    ].join("\n");
    expect(missingNames(markdown)).toEqual([]);
  });

  test("関数の中に閉じた定義は、定義として数えない", () => {
    const html = '<button onclick="hidden(); alsoHidden()">押す</button>';
    const script = [
      "(function() { function hidden() {} })();",
      "document.addEventListener('DOMContentLoaded', function() { var alsoHidden = function() {}; });",
    ].join("\n");
    expect(missingNames(doc(html, script))).toEqual(["hidden", "alsoHidden"]);
  });

  test("window. を付けた呼び出しは、window のプロパティになる定義だけを通す", () => {
    const html = '<button onclick="window.openThing(this)">開く</button>';
    // トップレベルの const・let・class は、window のプロパティにならない
    expect(missingNames(doc(html, "const openThing = (button) => {};"))).toEqual(["window.openThing"]);
    expect(missingNames(doc(html, "let openThing = function() {};"))).toEqual(["window.openThing"]);
    // 同じ定義でも、window. を付けずに呼べば届く
    expect(missingNames(doc('<button onclick="openThing(this)">開く</button>', "const openThing = () => {};"))).toEqual([]);
    // function と var は、window のプロパティになる
    expect(missingNames(doc(html, "function openThing() {}"))).toEqual([]);
    expect(missingNames(doc(html, "var openThing = function() {};"))).toEqual([]);
  });

  test("ページの準備を待ってから定義する書き方を、止めない", () => {
    const html = '<button onclick="one(); two(); three(); four(); five(); six()">押す</button>';
    const script = [
      "document.addEventListener('DOMContentLoaded', function() { window.one = function() {}; });",
      "document.fonts.ready.then(function() { window.two = function() {}; });",
      "(function(root) { root.three = function() {}; })(window);",
      "Object.assign(window, { four: function() {} });",
      "Object.defineProperty(window, 'five', { value: function() {} });",
      "var six; fetch('/api').then(function() { six = function() {}; });",
    ].join("\n");
    expect(missingNames(doc(html, script))).toEqual([]);
  });

  test("ほかの文書に定義があっても、その文書に無ければ見つける", () => {
    const html = '<button onclick="closeSidebarDrawer()">閉じる</button>';
    expect(missingNames(doc(html, "function openSidebarDrawer() {}"))).toEqual(["closeSidebarDrawer"]);
  });

  test("メソッド呼び出しと、文字列・コメントの中の名前は関数として数えない", () => {
    expect(calledFunctions("this.classList.toggle('open'); event.stopPropagation()")).toEqual([]);
    expect(calledFunctions("copyText(this, 'npm run build(1)')")).toEqual(["copyText"]);
    expect(calledFunctions("go(1) /* back(2) */ // stop(3)")).toEqual(["go"]);
    expect(calledFunctions("if (ready) { return start(1) }")).toEqual(["start"]);
  });

  test("window. や globalThis. を付けた呼び出しは、付けた形のまま数える", () => {
    expect(calledFunctions("window.closeAlert(this); globalThis.openMenu(); self.reset()")).toEqual([
      "window.closeAlert",
      "globalThis.openMenu",
      "self.reset",
    ]);
    expect(missingNames(doc('<button onclick="window.closeAlert(this)">閉じる</button>'))).toEqual([
      "window.closeAlert",
    ]);
  });

  test("?.() の呼び出し、new、テンプレート文字列の中の呼び出しも数える", () => {
    // 宣言の無い名前は、?.() を付けて呼んでもエラーになる
    expect(calledFunctions("openThing?.(this)")).toEqual(["openThing"]);
    // 名前を文字列で書いた形。window.f と同じに数える。名前を計算する形は分からないので数えない
    expect(calledFunctions("window['openThing'](this); self[\"other\"](); window[name](); window['a-b']()")).toEqual([
      "window.openThing",
      "self.other",
    ]);
    expect(calledFunctions("new Thing(this)")).toEqual(["Thing"]);
    expect(calledFunctions("show(`残り ${count()} 件`)")).toEqual(["show", "count"]);
  });

  test("属性の中で宣言した名前の呼び出しは、ページの関数として数えない", () => {
    expect(calledFunctions("const run = () => alert('OK'); run()")).toEqual(["alert"]);
    expect(calledFunctions("function go(done) { done(); helper() } go(finish)")).toEqual(["helper"]);
    expect(calledFunctions("[1, 2].forEach(function(fn) { fn() })")).toEqual([]);
    expect(calledFunctions("var { open, close: shut } = api; open(); shut(); close()")).toEqual(["close"]);
    // self という名前の変数は、グローバルの self ではない。宣言していなければ、グローバルとして数える
    expect(calledFunctions("const self = this; self.setAttribute('data-open', '1')")).toEqual([]);
    expect(calledFunctions("self.openThing(this)")).toEqual(["self.openThing"]);
    // 宣言していない名前は、同じ属性の中にほかの宣言があっても数える
    const html = "<button onclick=\"const run = () => alert('OK'); run(); missing()\">押す</button>";
    expect(missingNames(doc(html))).toEqual(["missing"]);
  });

  test("ブラウザと JavaScript に元からある関数は、定義が無くても通す", () => {
    const html = [
      "<button onclick=\"setTimeout(function() { alert('done') }, 0)\">押す</button>",
      "<button onclick=\"window.open('/help'); print(); scrollTo(0, 0)\">押す</button>",
      "<button onclick=\"if (confirm('消しますか？')) requestAnimationFrame(function() {})\">押す</button>",
      "<button onclick=\"this.dataset.at = String(new Date()); this.value = parseInt('1', 10)\">押す</button>",
    ].join("\n");
    expect(missingNames(doc(html))).toEqual([]);
  });

  test("ブラウザに元からあるオブジェクトを関数として呼んでいたら見つける", () => {
    expect(missingNames(doc('<button onclick="status(this); history(1)">押す</button>'))).toEqual([
      "status",
      "history",
    ]);
  });

  test("ブラウザのグローバルの一覧を読めている", () => {
    // 同梱の TypeScript の型定義の形が変わって、一覧が空になったまま通ることを防ぐ
    const globals = browserGlobals();
    expect(globals.callable).toEqual(
      expect.arrayContaining([
        "alert",
        "setTimeout",
        "fetch",
        "requestAnimationFrame",
        "URL",
        "IntersectionObserver",
        "Image",
        "webkitURL",
      ])
    );
    expect(globals.objects).toEqual(
      expect.arrayContaining(["document", "navigator", "localStorage", "CSS", "onload", "innerWidth"])
    );
    expect(globals.callable.length).toBeGreaterThan(500);
  });

  test("onclick 以外のイベント属性も見る", () => {
    const html = '<input onchange="validate(this)" onkeydown="jump(event)">';
    expect(missingNames(doc(html, "function validate() {}"))).toEqual(["jump"]);
  });

  test("属性名に大文字が混ざっていても見る", () => {
    // HTML は属性名の大文字と小文字を区別しない。onClick も onclick として動く
    const sample = parseDocSample(doc('<button onClick="openThing(this)" ONFOCUS="warm()">開く</button>'));
    expect(sample.handlers.map((h) => h.attribute)).toEqual(["onclick", "onfocus"]);
    expect(missingFunctions(sample).map((m) => m.name)).toEqual(["openThing", "warm"]);
  });

  test("コードブロックを言語つきで順に取り出す", () => {
    const blocks = codeBlocks(["a", "```html", "<p>1</p>", "```", "b", "```", "図", "```", "```js", "x()", "```"].join("\n"));
    expect(blocks.map((b) => [b.lang, b.code, b.line])).toEqual([
      ["html", "<p>1</p>", 2],
      ["", "図", 6],
      ["js", "x()", 9],
    ]);
    // 言語のあとに情報が付いていても、次のコードブロックとずれない
    const titled = codeBlocks(["```html title=\"例\"", "<p>1</p>", "```", "```css", "p {}", "```"].join("\n"));
    expect(titled.map((b) => [b.lang, b.code])).toEqual([
      ["html", "<p>1</p>"],
      ["css", "p {}"],
    ]);
    // 箇条書きの中に字下げして書いたものも、GitHub ではコードブロックとして表示される
    const nested = codeBlocks(["- 保存", "", "  ```html", "  <p>1</p>", "  ```", "", "```css:a.css", "p {}", "```"].join("\n"));
    expect(nested.map((b) => [b.lang, b.code, b.line])).toEqual([
      ["html", "  <p>1</p>", 3],
      ["css", "p {}", 7],
    ]);
  });

  test("見本の HTML・CSS・JavaScript を、種類ごとに取り出す", () => {
    const sample = parseDocSample(
      [
        "```html",
        '<button onclick="go()">押す</button>',
        "<script>function inline() {}</script>",
        "```",
        "```css",
        ".a { color: red; }",
        "```",
        "```javascript",
        "function go() {}",
        "```",
      ].join("\n")
    );
    expect(sample.css).toEqual([".a { color: red; }"]);
    expect(sample.blockScripts).toEqual(["function go() {}"]);
    expect(sample.scripts).toEqual(["function go() {}", "function inline() {}"]);
    expect(sample.handlers.map((h) => [h.attribute, h.calls])).toEqual([["onclick", ["go"]]]);
  });

  test("置き換える箇所が 1 つでないときは、例外にする", () => {
    expect(replaceOnce("a b c", "b", "x")).toBe("a x c");
    expect(() => replaceOnce("a b b", "b", "x")).toThrow("2 個");
    expect(() => replaceOnce("a c", "b", "x")).toThrow("0 個");
  });
});
