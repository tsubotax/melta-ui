/**
 * テスト用: 文書（components/*.md など）に載っている見本を読む道具。
 *
 * 見本は、HTML のコードブロックと JavaScript のコードブロックに分かれて載っている。
 * ここでは、1 つの文書からその両方を書かれたままの文字列で取り出し、
 * 「HTML のボタンが呼ぶ関数」と「JavaScript が定義する名前」を調べられるようにする。
 * どちらも、コードを動かさずに構文だけを見る。
 * 見本を 1 枚のページにする関数もここに置く。
 * sample-lint.spec.ts と、sample-handlers.spec.ts などの見本を動かす検査が使う。
 */
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import vm from "node:vm";
import { parse, type HTMLElement } from "node-html-parser";
import ts from "typescript";
import { codeBlocks, type CodeBlock } from "../../scripts/design/doc-code-blocks.js";

export { codeBlocks, type CodeBlock };

/** 見本を載せている文書のフォルダ */
export const DOC_DIRS = ["components", "patterns", "foundations"];

/** type を省くと、見本をフォームの中に写したときに送信ボタンになってしまう。 */
export function buttonsWithoutType(root: HTMLElement): HTMLElement[] {
  return root.querySelectorAll("button").filter((el) => !el.getAttribute("type"));
}

export interface InlineHandler {
  /** onclick などの属性名（小文字にそろえたもの） */
  attribute: string;
  /** 属性に書かれたコード */
  code: string;
  /** そのコードが呼ぶ関数。書かれた形のままで、`f()` は "f"、`window.f()` は "window.f" */
  calls: string[];
  /** その HTML が載っているコードブロックの行 */
  line: number;
}

export interface DocSample {
  /** リポの root からのパス */
  path: string;
  /** HTML のコードブロック（書かれたまま） */
  html: CodeBlock[];
  /** CSS のコードブロックの中身 */
  css: string[];
  /** JavaScript のコードブロック（```javascript / ```js）の中身 */
  blockScripts: string[];
  /** 見本の JavaScript のすべて。blockScripts と、HTML のコードブロックにある <script> の中身 */
  scripts: string[];
  /** HTML に書かれたインラインのイベント属性 */
  handlers: InlineHandler[];
}

/** グローバルそのものを指す名前。`window.f()` と書くと、f をグローバルのプロパティとして探す */
const GLOBAL_OBJECTS = new Set(["window", "globalThis", "self"]);

function parseScript(code: string): ts.SourceFile {
  return ts.createSourceFile("sample.js", code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
}

/** 宣言が作る名前。`const { a, b: [c] } = …` なら a と c */
function bindingNames(name: ts.BindingName): string[] {
  return ts.isIdentifier(name)
    ? [name.text]
    : name.elements.flatMap((element) => (ts.isOmittedExpression(element) ? [] : bindingNames(element.name)));
}

/**
 * コードが呼ぶ関数を、書かれた形のまま返す。`f()` は "f"、`window.f()` と `window['f']()` は "window.f"。
 * `a.b()` のようなメソッド呼び出しは数えない。文字列とコメントの中の名前も数えない。
 * そのコードの中で宣言した名前（変数・関数・引数）の呼び出しも数えない。ページの関数ではないため。
 */
export function calledFunctions(code: string): string[] {
  const calls = new Set<string>();
  const locals = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      let callee: ts.Expression = node.expression;
      while (ts.isParenthesizedExpression(callee)) callee = callee.expression;
      if (ts.isIdentifier(callee)) {
        calls.add(callee.text);
      } else if (
        (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) &&
        ts.isIdentifier(callee.expression) &&
        GLOBAL_OBJECTS.has(callee.expression.text)
      ) {
        // window['f']() は、名前が文字列で書かれていて、英数字・_・$ だけでできている形を数える
        const name = ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : ts.isStringLiteralLike(callee.argumentExpression) && /^[A-Za-z_$][\w$]*$/.test(callee.argumentExpression.text)
            ? callee.argumentExpression.text
            : null;
        if (name !== null) calls.add(`${callee.expression.text}.${name}`);
      }
    }
    if (ts.isVariableDeclaration(node) || ts.isParameter(node)) {
      bindingNames(node.name).forEach((name) => locals.add(name));
    } else if (
      (ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isClassDeclaration(node) ||
        ts.isClassExpression(node)) &&
      node.name
    ) {
      locals.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(parseScript(code));
  // `const self = this; self.focus()` のように、先頭の名前を属性の中で宣言していれば、グローバルの呼び出しではない
  return [...calls].filter((call) => !locals.has(call.split(".")[0]));
}

/** Markdown の文字列から、見本の HTML・CSS・JavaScript・インラインのイベント属性を取り出す */
export function parseDocSample(markdown: string, path = "(文字列)"): DocSample {
  const blocks = codeBlocks(markdown);
  const html = blocks.filter((b) => b.lang === "html");
  const css = blocks.filter((b) => b.lang === "css").map((b) => b.code);
  const blockScripts = blocks.filter((b) => b.lang === "javascript" || b.lang === "js").map((b) => b.code);
  const scripts = [...blockScripts];
  const handlers: InlineHandler[] = [];

  for (const block of html) {
    const root = parse(block.code);
    for (const script of root.querySelectorAll("script")) {
      if (!script.getAttribute("src")) scripts.push(script.textContent);
    }
    for (const el of root.querySelectorAll("*")) {
      for (const [name, code] of Object.entries(el.attributes)) {
        // HTML の属性名は大文字と小文字を区別しない。onClick と書いても onclick として動く
        const attribute = name.toLowerCase();
        if (!/^on[a-z]+$/.test(attribute)) continue;
        handlers.push({ attribute, code, calls: calledFunctions(code), line: block.line });
      }
    }
  }
  return { path, html, css, blockScripts, scripts, handlers };
}

/** リポの文書を読んで、見本を取り出す */
export function readDocSample(path: string): DocSample {
  return parseDocSample(readFileSync(resolve(path), "utf-8"), path);
}

/** 見本を載せている文書（DOC_DIRS の直下の .md）のパス */
export function docPaths(): string[] {
  return DOC_DIRS.flatMap((dir) =>
    readdirSync(resolve(dir))
      .filter((name) => name.endsWith(".md"))
      .sort()
      .map((name) => join(dir, name))
  );
}

/** text の中にちょうど 1 つある from を to に置き換える。無いか、2 つ以上あれば例外にする */
export function replaceOnce(text: string, from: string, to: string): string {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`置き換える箇所が ${count} 個あります（1 個のはず）: ${from}`);
  return text.replace(from, () => to);
}

/** 見出しの直後にある、指定した言語のコードブロックの中身 */
export function codeBlockAfter(markdown: string, heading: string, lang: string): string {
  const start = markdown.indexOf(heading);
  if (start < 0) throw new Error(`見出しが見つかりません: ${heading}`);
  const block = codeBlocks(markdown.slice(start)).find((b) => b.lang === lang);
  if (!block) throw new Error(`コードブロックが見つかりません: ${heading}（${lang}）`);
  return `${block.code}\n`;
}

/** ダークモードの節（foundations/theme.md）にある、CSS と HTML の見本 */
export function darkModeSample(): { css: string; html: string } {
  const markdown = readFileSync(resolve("foundations/theme.md"), "utf-8");
  const heading = "### セマンティック変数とダークモード";
  return { css: codeBlockAfter(markdown, heading, "css"), html: codeBlockAfter(markdown, heading, "html") };
}

export interface SamplePage {
  /** 見本の HTML。1 つのコードブロックが 1 要素 */
  html: string[];
  /** 見本の JavaScript。末尾の <script> に 1 つずつ置く */
  scripts: string[];
  /** <head> に入れる CSS */
  css?: string;
  /** 見本の前に置く HTML（テストが足す要素） */
  before?: string;
}

/**
 * 見本を 1 枚のページにする。HTML を書かれた順に並べ、JavaScript を </body> の前に置く。
 * HTML のコードブロックにある <script> は、その場に残る（書かれた位置で動く）。
 */
export function samplePageHtml(page: SamplePage): string {
  return [
    '<!doctype html><html lang="ja"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>見本</title><style>${page.css ?? ""}</style></head>`,
    "<body>",
    page.before ?? "",
    ...page.html.map((html) => `<section class="doc-sample">\n${html}\n</section>`),
    ...page.scripts.map((script) => `<script>\n${script}\n</script>`),
    "</body></html>",
  ].join("\n");
}

export interface DefinedNames {
  /** グローバルのプロパティになる名前。`f()` でも `window.f()` でも届く */
  onGlobal: Set<string>;
  /** トップレベルの let・const・class の名前。`f()` では届くが、window のプロパティにはならない */
  lexical: Set<string>;
}

/**
 * 見本の JavaScript が、グローバルに定義する名前。コードは動かさず、構文だけを見る。
 *
 * 定義として数える書き方:
 * - トップレベルの function・var・let・const・class。関数の中に書いたものは、外から呼べないので数えない
 * - プロパティへの代入（`window.f = …`）。関数の中に書いてあっても数える。
 *   `root.f = …` のように、代入先がグローバルかどうか構文から分からないものも、定義として数える
 * - `Object.assign(window, { f })`、`Object.defineProperty(window, "f", …)`、`Object.defineProperties`
 *
 * 名前を計算して作る書き方は、ここでは分からない。定義が無いものとして扱う。
 * 定義がページで実際に届くか、関数かどうかは、実ブラウザの検査（sample-handlers-browser.spec.ts）が確かめる。
 */
export function definedNames(scripts: string[]): DefinedNames {
  const onGlobal = new Set<string>();
  const lexical = new Set<string>();

  /** `a.f` や `a["f"]` の f */
  const propertyName = (node: ts.Node): string | null => {
    if (ts.isPropertyAccessExpression(node)) return node.name.text;
    if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)) {
      return node.argumentExpression.text;
    }
    return null;
  };

  /** オブジェクトリテラルのキー */
  const keysOf = (node: ts.Node | undefined): string[] =>
    node && ts.isObjectLiteralExpression(node)
      ? node.properties.flatMap((property) =>
          property.name && (ts.isIdentifier(property.name) || ts.isStringLiteralLike(property.name))
            ? [property.name.text]
            : []
        )
      : [];

  /** `Object.assign(…)` のような呼び出しなら、そのメソッド名 */
  const objectMethod = (node: ts.CallExpression): string | null =>
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    node.expression.expression.text === "Object"
      ? node.expression.name.text
      : null;

  // top は、node が関数の外（スクリプトのトップレベル）にあるかどうか
  const visit = (node: ts.Node, top: boolean): void => {
    if (top && ts.isFunctionDeclaration(node) && node.name) onGlobal.add(node.name.text);
    if (top && ts.isClassDeclaration(node) && node.name) lexical.add(node.name.text);
    if (top && ts.isVariableDeclarationList(node)) {
      const names = node.flags & ts.NodeFlags.BlockScoped ? lexical : onGlobal;
      for (const declaration of node.declarations) bindingNames(declaration.name).forEach((name) => names.add(name));
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
    ) {
      // トップレベルの `f = …` は、宣言が無くてもグローバルのプロパティになる
      const name = propertyName(node.left) ?? (top && ts.isIdentifier(node.left) ? node.left.text : null);
      if (name) onGlobal.add(name);
    }
    if (ts.isCallExpression(node)) {
      const method = objectMethod(node);
      const [, second, ...rest] = node.arguments;
      if (method === "assign") [second, ...rest].forEach((arg) => keysOf(arg).forEach((key) => onGlobal.add(key)));
      if (method === "defineProperties") keysOf(second).forEach((key) => onGlobal.add(key));
      if (method === "defineProperty" && second && ts.isStringLiteralLike(second)) onGlobal.add(second.text);
    }
    const inner = top && !ts.isFunctionLike(node);
    ts.forEachChild(node, (child) => visit(child, inner));
  };

  for (const script of scripts) visit(parseScript(script), true);
  return { onGlobal, lexical };
}

export interface BrowserGlobals {
  /** 呼べるもの。関数（alert, setTimeout など）とコンストラクタ（URL, IntersectionObserver など） */
  callable: string[];
  /** 呼べないもの（document, navigator, innerWidth, onload など） */
  objects: string[];
}

let cachedGlobals: BrowserGlobals | null = null;

/**
 * ブラウザに元からあるグローバルの名前。同梱の TypeScript が持つ DOM の型定義（lib.dom.d.ts）から読む。
 * 手で一覧を持たないのは、見本が window.open や new URL を使っただけで検査が止まるのを防ぐため。
 * 呼べるかどうかは、型に呼び出しか new の書き方があるかで分ける。
 */
export function browserGlobals(): BrowserGlobals {
  if (cachedGlobals) return cachedGlobals;
  const libPath = createRequire(resolve("package.json")).resolve("typescript/lib/lib.dom.d.ts");
  const source = ts.createSourceFile(libPath, readFileSync(libPath, "utf-8"), ts.ScriptTarget.Latest);
  const callable = new Set<string>();
  const objects = new Set<string>();
  /** `declare var webkitURL: typeof URL` のような、別の名前と同じ型のもの */
  const aliases: Array<[string, string]> = [];

  const hasSignature = (type: ts.TypeNode): boolean =>
    ts.isFunctionTypeNode(type) ||
    ts.isConstructorTypeNode(type) ||
    (ts.isTypeLiteralNode(type) &&
      type.members.some((m) => ts.isCallSignatureDeclaration(m) || ts.isConstructSignatureDeclaration(m)));

  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) callable.add(statement.name.text);
    if (ts.isModuleDeclaration(statement)) objects.add(statement.name.text);
    if (!ts.isVariableStatement(statement)) continue;
    for (const { name, type } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !type) continue;
      if (ts.isTypeQueryNode(type) && ts.isIdentifier(type.exprName)) aliases.push([name.text, type.exprName.text]);
      else (hasSignature(type) ? callable : objects).add(name.text);
    }
  }
  for (const [name, target] of aliases) (callable.has(target) ? callable : objects).add(name);
  for (const name of callable) objects.delete(name);

  cachedGlobals = { callable: [...callable], objects: [...objects] };
  return cachedGlobals;
}

/** JavaScript そのものが持つ関数（parseInt, Number, Promise など）。中身が空の環境に最初からある関数を数える */
const LANGUAGE_FUNCTIONS = vm.runInNewContext(
  'Object.getOwnPropertyNames(globalThis).filter((name) => typeof globalThis[name] === "function")'
) as string[];

export interface MissingFunction {
  path: string;
  /** 呼び出しに書かれた形（"f" か "window.f"） */
  name: string;
  handler: InlineHandler;
}

/** インラインのイベント属性が呼ぶ関数のうち、同じ文書の JavaScript に定義が見当たらないもの */
export function missingFunctions(sample: DocSample): MissingFunction[] {
  const defined = definedNames(sample.scripts);
  const builtin = new Set([...LANGUAGE_FUNCTIONS, ...browserGlobals().callable]);
  const missing: MissingFunction[] = [];
  for (const handler of sample.handlers) {
    for (const call of handler.calls) {
      // `window.f()` に届くのは、グローバルのプロパティになる名前だけ
      const viaGlobal = call.includes(".");
      const name = call.slice(call.indexOf(".") + 1);
      const found = defined.onGlobal.has(name) || (!viaGlobal && defined.lexical.has(name)) || builtin.has(name);
      if (!found) missing.push({ path: sample.path, name: call, handler });
    }
  }
  return missing;
}
