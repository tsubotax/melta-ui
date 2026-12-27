/**
 * export-samples.ts — 文書の見本を、契約の htmlSample へ写す。
 *
 * 生成元: components/*.md の、`contract` の印を付けたコードブロック
 * 出力先: design/contracts/components/*.contract.json の htmlSample（ほかのキーには触らない）
 *
 * なぜ要るか: 契約の htmlSample は、MCP の get_component が AI に渡し、npm でも配る見本。
 * 文書と契約の 2 か所に手で書いていたので、文書の見本だけが直り、契約の見本は
 * 押しても動かないまま残っていた。見本は文書に書き、契約へはここで写す。
 *
 * 印の書き方（GitHub の表示は変わらない）:
 * - ```html contract                      htmlSample が文字列の契約
 * - ```html contract=basic                htmlSample が種類ごとの object の契約。basic はそのキー
 * - ```javascript contract=underline,bar  見本を動かす処理。いくつかの種類で共用できる
 *
 * 同じ見本の印が付いたコードブロックは、文書の順につなぐ。HTML が先で、JavaScript は
 * 1 つの <script> にまとめて最後に置く。
 *
 * 新しい部品は、契約に "htmlSample": ""（または種類ごとの空文字）を書き、文書の見本に印を付けて
 * npm run design:build を流す。
 *
 * drift-check が「写し直した内容と契約の一致」を監視する。
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import ts from "typescript";
import { codeBlocks } from "./doc-code-blocks.js";

const CONTRACTS_DIR = "design/contracts/components";
const DOCS_DIR = "components";

/** ```html contract のような印。1 つ目の組は HTML のとき、2 つ目の組は種類の名前（カンマ区切り） */
const MARK = /^(?:(html)|javascript|js)\s+contract(?:=([\w-]+(?:,[\w-]+)*))?$/i;

type HtmlSample = string | Record<string, string>;

/**
 * 文書の印の付いたコードブロックから、契約の見本を作る。current（いまの htmlSample）と同じ形で返す。
 * 写せないときは sample を返さず、直す場所を errors に書く。
 */
export function samplesFromDoc(
  markdown: string,
  path: string,
  current: HtmlSample | undefined
): { sample?: HtmlSample; errors: string[] } {
  const errors: string[] = [];
  // htmlSample が文字列の契約は、名前の無い見本を 1 つ持つものとして扱う
  const names = typeof current === "string" ? [""] : Object.keys(current ?? {});
  const found = new Map(names.map((name) => [name, { html: [] as string[], script: [] as string[] }]));

  for (const block of codeBlocks(markdown)) {
    // "html:contract.html" のような書き方は印ではない。空白の後ろか、先頭に書いた contract だけを見る
    if (!/(?:^|\s)contract/i.test(block.info)) continue;
    const at = `${path}:${block.line}`;
    const mark = MARK.exec(block.info);
    if (!mark) {
      errors.push(`${at} の印「${block.info}」が読めません。「html contract」か「javascript contract=種類の名前」のように書く`);
      continue;
    }
    if (block.code.trim() === "") {
      errors.push(`${at} の見本が空です`);
      continue;
    }
    if (!mark[1] && /<\/script/i.test(block.code)) {
      errors.push(`${at} の JavaScript に </script があります。契約では <script> に入れるので、そこで切れてしまう`);
      continue;
    }
    for (const name of new Set((mark[2] ?? "").split(","))) {
      const parts = found.get(name);
      if (parts) parts[mark[1] ? "html" : "script"].push(block.code);
      else errors.push(`${at} の印「${block.info}」に合う見本が、契約の htmlSample にありません。${hint(current)}`);
    }
  }

  const made = names.map((name): [string, string] => {
    const { html, script } = found.get(name)!;
    if (html.length === 0) {
      errors.push(`${path} に「html contract${name && `=${name}`}」の印の付いたコードブロックがありません`);
    }
    const blocks = script.length > 0 ? [...html, `<script>\n${script.join("\n\n")}\n</script>`] : html;
    return [name, blocks.join("\n\n")];
  });
  if (errors.length > 0 || current === undefined) return { errors };
  return { sample: typeof current === "string" ? made[0][1] : Object.fromEntries(made), errors };
}

function hint(current: HtmlSample | undefined): string {
  if (current === undefined) return '見本を足すときは、先に契約へ "htmlSample": "" を書く';
  return typeof current === "string" ? "種類の名前は付けない" : `書ける名前: ${Object.keys(current).join(", ")}`;
}

/** 契約の JSON の文字列のうち、htmlSample の値だけを差し替える。ほかの書式（改行や 1 行にまとめた object）は変えない */
export function replaceHtmlSample(json: string, sample: HtmlSample, path: string): string {
  const source = ts.parseJsonText(path, json);
  const property = (node: ts.Node, name: string): ts.Expression => {
    const hit = ts.isObjectLiteralExpression(node)
      ? node.properties.find((p) => p.name && ts.isStringLiteral(p.name) && p.name.text === name)
      : undefined;
    if (!hit || !ts.isPropertyAssignment(hit)) throw new Error(`${path} に ${name} がありません`);
    return hit.initializer;
  };
  const target = property(source.statements[0].expression, "htmlSample");
  const edits: Array<[ts.Expression, string]> =
    typeof sample === "string"
      ? [[target, sample]]
      : Object.entries(sample).map(([name, html]) => [property(target, name), html]);

  // 後ろから差し替えて、前の位置をずらさない
  const after = edits
    .sort(([a], [b]) => b.pos - a.pos)
    .reduce((text, [node, html]) => text.slice(0, node.getStart(source)) + JSON.stringify(html) + text.slice(node.end), json);
  if (!isDeepStrictEqual(JSON.parse(after), { ...JSON.parse(json), htmlSample: sample })) {
    throw new Error(`${path} の htmlSample 以外の値が変わってしまいます`);
  }
  return after;
}

/** リポのすべての契約の見本を、文書から写し直して比べる。errors があるときの stale は、写せた分だけ */
export function checkContractSamples(root: string): {
  total: number;
  /** 見本が文書と違う契約と、写し直した JSON */
  stale: Array<{ path: string; json: string }>;
  errors: string[];
} {
  const stale: Array<{ path: string; json: string }> = [];
  const errors: string[] = [];
  let total = 0;
  const docs = new Set(readdirSync(resolve(root, DOCS_DIR)).filter((f) => f.endsWith(".md")).map((f) => `${DOCS_DIR}/${f}`));

  const read = (docPath: string, current: HtmlSample | undefined): HtmlSample | undefined => {
    try {
      const result = samplesFromDoc(readFileSync(resolve(root, docPath), "utf-8"), docPath, current);
      errors.push(...result.errors);
      return result.sample;
    } catch (error) {
      errors.push(`${docPath}: ${(error as Error).message}`);
      return undefined;
    }
  };

  for (const file of readdirSync(resolve(root, CONTRACTS_DIR)).filter((f) => f.endsWith(".contract.json")).sort()) {
    const path = `${CONTRACTS_DIR}/${file}`;
    const before = readFileSync(resolve(root, path), "utf-8");
    const { id, docPath: written, htmlSample } = JSON.parse(before) as { id: string; docPath?: string; htmlSample?: HtmlSample };
    if (htmlSample === undefined) continue;
    total++;
    // docPath は省ける。"./components/a.md" のような書き方も、docs の書き方にそろえる
    const docPath = posix.normalize(written || `${DOCS_DIR}/${id}.md`);
    docs.delete(docPath);
    const sample = read(docPath, htmlSample);
    if (sample === undefined) continue;
    const json = replaceHtmlSample(before, sample, path);
    if (json !== before) stale.push({ path, json });
  }
  // htmlSample を持つ契約の無い文書に、印だけが付いていないか
  for (const docPath of docs) read(docPath, undefined);
  return { total, stale, errors };
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const { total, stale, errors } = checkContractSamples(root);
  if (errors.length > 0) {
    // 1 件でも写せなければ、どの契約にも書き込まない
    for (const message of errors) console.error(`  ❌ ${message}`);
    process.exit(1);
  }
  for (const { path, json } of stale) {
    writeFileSync(resolve(root, path), json, "utf-8");
    console.log(`  ✅ ${path} の htmlSample を更新しました`);
  }
  console.log(`  ✅ 契約 ${total} 件の見本は、文書の見本と同じです（更新 ${stale.length} 件）`);
}
