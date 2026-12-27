/**
 * テスト用: components/sidebar.md の見本を読み、そのまま動くページの中身に組み立てる道具。
 *
 * レスポンシブの見本は、HTML（§6-3）と JavaScript（§6-4）が別のコードブロックにあり、
 * ナビは「§6-1 と同じ」というコメントで省いてある。ここでは見本に書かれたままの文字列を取り出し、
 * 省かれた所に §6-1 の該当部分を入れる。
 * 見出しやコメントが見つからなければ例外にして、見本の形が変わったことにテストで気づけるようにする。
 * sidebar-drawer.spec.ts と sidebar-drawer-browser.spec.ts が使う。
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { codeBlocks } from "../../scripts/design/doc-code-blocks.js";

export const SIDEBAR_DOC_PATH = "components/sidebar.md";

/** 見出しの直後にある、指定した言語のコードブロックの中身 */
export function codeBlockAfter(markdown: string, heading: string, lang: string): string {
  const start = markdown.indexOf(heading);
  if (start < 0) throw new Error(`見出しが見つかりません: ${heading}`);
  const block = codeBlocks(markdown.slice(start)).find((b) => b.lang === lang);
  if (!block) throw new Error(`コードブロックが見つかりません: ${heading}（${lang}）`);
  return `${block.code}\n`;
}

export interface SidebarSample {
  /** §6-3 の HTML（見本に書かれたまま） */
  html: string;
  /** §6-4 の JavaScript（見本に書かれたまま） */
  script: string;
  /** §6-3 の省略に §6-1 のナビを入れ、メインに中身を入れた HTML */
  body: string;
}

/** メインに入れる中身。Tab で止まる要素が 2 つと、縦にスクロールできる量の行 */
const MAIN_CONTENT = [
  '<h1 class="text-2xl font-bold text-slate-900">ダッシュボード</h1>',
  '<a id="main-link" href="#" class="text-primary-600 underline">メインのリンク</a>',
  '<button id="main-button" type="button" class="ml-3 px-4 py-2 rounded-lg bg-primary-500 text-white">メインのボタン</button>',
  ...Array.from({ length: 30 }, (_, i) => `<p class="mt-4 text-base text-body">行 ${i + 1}</p>`),
].join("\n");

export function readSidebarSample(
  markdown: string = readFileSync(resolve(SIDEBAR_DOC_PATH), "utf-8")
): SidebarSample {
  const standard = codeBlockAfter(markdown, "### 6-1.", "html");
  const html = codeBlockAfter(markdown, "### 6-3.", "html");
  const script = codeBlockAfter(markdown, "### 6-4.", "javascript");

  // §6-1 から Header / Navigation / Footer を切り出す
  const cut = (re: RegExp, name: string): string => {
    const m = standard.match(re);
    if (!m) throw new Error(`§6-1 から ${name} を切り出せません`);
    return m[0];
  };
  const header = cut(/<!-- Header -->[\s\S]*?(?=\n\s*<!-- Navigation -->)/, "Header");
  const nav = cut(/<!-- Navigation -->[\s\S]*?<\/nav>/, "Navigation");
  const footer = cut(/<!-- Footer -->[\s\S]*?(?=\n\s*<\/aside>)/, "Footer");

  let body = html;
  const fill = (placeholder: string, content: string): void => {
    if (body.split(placeholder).length !== 2) {
      throw new Error(`§6-3 に「${placeholder}」がちょうど 1 つあるはずです`);
    }
    body = body.replace(placeholder, () => content);
  };
  fill("<!-- Header / Nav / Footer は §6-1 と同じ -->", `${header}\n${nav}\n${footer}`);
  fill("<!-- Nav / Footer は §6-1 と同じ -->", `${nav}\n${footer}`);
  fill("<!-- コンテンツ -->", MAIN_CONTENT);

  return { html, script, body };
}

/** 見本の HTML と JavaScript を、1 枚のページにする（CSS は呼び出し側が入れる） */
export function sidebarPageHtml(body: string, script: string): string {
  return [
    '<!doctype html><html lang="ja"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1"></head>',
    `<body>${body}<script>${script}</script></body></html>`,
  ].join("\n");
}

/** Drawer（id="sidebar-drawer" の aside）の開始タグ。属性の並びに頼らずに探す */
const DRAWER_TAG = /<aside\b(?:[^>"']|"[^"]*"|'[^']*')*?(?<=\s)id="sidebar-drawer"(?:[^>"']|"[^"]*"|'[^']*')*>/;

function findDrawer(body: string): { start: number; tag: string; end: number } {
  const found = DRAWER_TAG.exec(body);
  const end = found ? body.indexOf("</aside>", found.index) : -1;
  if (!found || end < 0) throw new Error("Drawer が見つかりません");
  return { start: found.index, tag: found[0], end };
}

/** Drawer（id="sidebar-drawer" の aside）の中だけを書き換えた body を返す */
export function editDrawer(body: string, edit: (drawer: string) => string): string {
  const { start, end } = findDrawer(body);
  const edited = edit(body.slice(start, end));
  if (edited === body.slice(start, end)) throw new Error("Drawer の書き換えが効いていません");
  return body.slice(0, start) + edited + body.slice(end);
}

/** Drawer の開始タグから、属性を 1 つ外した body を返す（class などの値の中は触らない） */
export function removeDrawerAttribute(body: string, name: string): string {
  const { start, tag } = findDrawer(body);
  const edited = tag.replace(
    /\s+([^\s=>"'/]+)(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?/g,
    (attribute, attributeName: string) => (attributeName === name ? "" : attribute)
  );
  if (edited === tag) throw new Error(`Drawer に ${name} がありません`);
  return body.slice(0, start) + edited + body.slice(start + tag.length);
}
