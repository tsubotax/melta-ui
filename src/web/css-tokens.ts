import { dirname, resolve } from "node:path";
import colors from "color-name";
import postcss from "postcss";
import parse from "postcss-value-parser";

export interface CssSource {
  file: string;
  css: string;
}

export interface CssTokenInput {
  themes?: readonly CssSource[];
  components: readonly CssSource[];
  /** JSや別パッケージから提供する変数。ワイルドカードは使わない。 */
  externals?: readonly string[];
}

export interface CssTokenViolation {
  file: string;
  line: number;
  column: number;
  property: string;
  kind: "literal" | "undefined";
  token: string;
}

const spacing = /^(?:(?:scroll-)?(?:padding|margin)(?:-|$)|(?:grid-)?(?:row-|column-)?gap$|border-spacing$|border(?:-.*)?-radius$)/;
const colorProperties = new Set([
  "color", "background", "background-image", "fill", "stroke", "outline", "text-shadow",
  "box-shadow", "filter", "backdrop-filter", "text-decoration", "text-emphasis", "column-rule",
  "border-image", "border-image-source", "text-stroke",
]);
const border = /^border(?:-(?:block|inline)(?:-(?:start|end))?|-(?:top|right|bottom|left))?$/;
const colorFunction = /^(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color|device-cmyk)$/i;
const fontProperty = /^font(?:-(?:size|weight|family))?$/;
const cssWide = /^(?:inherit|initial|unset|revert|revert-layer)$/i;

// 色名と16進数だけを直書きとする。transparent、currentColor、強制カラーのシステム色はそのまま使える。
function literalColor(word: string) {
  return word.startsWith("#") || Object.hasOwn(colors, word.toLowerCase());
}

function significant(nodes: parse.Node[]) {
  return nodes.filter(n => n.type !== "space" && n.type !== "comment");
}

// 有効な var() の参照名を集める。代替値は、その場所に直接書く値と同じ条件（fallback）で調べる。
function tokenValue(
  node: parse.Node, refs: Set<string> | undefined, fallback: (nodes: parse.Node[]) => boolean,
): boolean {
  if (node.type !== "function" || node.value.toLowerCase() !== "var") return false;
  const args = significant(node.nodes);
  if (args[0]?.type !== "word") return false;
  refs?.add(args[0].value);
  return args.length === 1 || (args.length > 2 && fallback(args.slice(2)));
}

// calc 以外では「1rem*2」や「*var」が1語になる。文字列・コメント・URL は分割しない。
function parseDeclaration(value: string) {
  const parsed = parse(value);
  if (!value.includes("*") || !/\b(?:calc|min|max|clamp)\(/i.test(value)) return parsed;
  let split = false;
  parsed.walk(node => {
    if (node.type === "function" && node.value.toLowerCase() === "url") return false;
    if ((node.type === "word" || node.type === "function") && node.value.length > 1 && node.value.includes("*")) {
      node.value = node.value.replaceAll("*", " * ");
      split = true;
    }
  });
  return split ? parse(parsed.toString()) : parsed;
}

const channelName = /^(?:[rgbhslwacxyz]|alpha|none)$/i;
const mathFunction = /^(?:calc|min|max|clamp)?$/i; // 名前のない関数は式中の括弧。

// 式の中に書けるのは、変数、単位なしの数値、それらの計算。相対色では元の色成分も使える。
function mathTerm(node: parse.Node, refs: Set<string>, relativeColor = false): boolean {
  const all = (nodes: parse.Node[]) => nodes.every(n => mathTerm(n, refs, relativeColor));
  if (node.type === "function") {
    return tokenValue(node, refs, all) || (mathFunction.test(node.value) && all(significant(node.nodes)));
  }
  if (node.type !== "word") return node.type === "div";
  return /^[+*/-]$/.test(node.value) || Number.isFinite(Number(node.value)) ||
    (relativeColor && channelName.test(node.value));
}

// 数値だけの計算はトークンにならない。式全体のどこかで変数か元の色成分を使う。
function derivedMath(node: parse.Node, refs: Set<string>, relativeColor = false) {
  if (node.type !== "function" || !mathFunction.test(node.value)) return false;
  let derived = false;
  parse.walk([node], n => {
    if (n.type === "function" ? n.value.toLowerCase() === "var" : n.type === "word" && channelName.test(n.value)) derived = true;
  });
  return derived && mathTerm(node, refs, relativeColor);
}

// 倍率に使った数値の変数と、フォントや色成分そのものの変数を分けて追う。
function tokenExpression(nodes: parse.Node[], refs: Set<string>, ratios?: Set<string>): boolean {
  const parts = significant(nodes);
  if (parts.length === 1 && parts[0].type === "word") return cssWide.test(parts[0].value);
  return parts.some(n => n.type === "function") && parts.every(node => {
    if (node.type === "div") return node.value === "," || node.value === "/";
    return tokenValue(node, refs, rest => tokenExpression(rest, refs, ratios)) ||
      (!!ratios && derivedMath(node, ratios));
  });
}

// 相対色の元の色には、変数のほかに currentColor とシステム色を使える。
function baseColor(nodes: parse.Node[]): boolean {
  if (nodes.length !== 1) return false;
  return nodes[0].type === "word" ? !literalColor(nodes[0].value) : tokenValue(nodes[0], undefined, baseColor);
}

function tokenColor(fn: parse.FunctionNode, refs: Set<string>): boolean {
  const args = significant(fn.nodes);
  if (args[0]?.value.toLowerCase() === "from") {
    // color(from … srgb …) の色空間と、スラッシュの後の透明度は成分に含めない。
    const start = fn.value.toLowerCase() === "color" ? 3 : 2;
    const slash = args.findIndex(n => n.type === "div" && n.value === "/");
    const channels = args.slice(start, slash < 0 ? undefined : slash);
    const relative = (nodes: parse.Node[]): boolean => nodes.every(n =>
      n.type === "word" ? channelName.test(n.value) : tokenValue(n, refs, relative) || derivedMath(n, refs, true)
    );
    return baseColor(args.slice(1, 2)) && channels.length > 0 && relative(channels);
  }
  // rgb(var(--channels) / .5) と rgba(var(--channels), .5) の両方に対応。
  // カンマ記法は「チャンネル一式とα」か「3成分とα」の末尾だけが透明度。
  let end = args.findIndex(n => n.type === "div" && n.value === "/");
  if (end < 0) {
    end = args.length;
    if (/^(rgba?|hsla?)$/i.test(fn.value) && (end === 3 || end === 7) &&
        args[end - 2].type === "div" && args[end - 2].value === ",") end -= 2;
  }
  // color(display-p3 …) の先頭は色空間なので、成分に含めない。
  const start = fn.value.toLowerCase() === "color" && args[0]?.type === "word" ? 1 : 0;
  const channels = args.slice(start, end);
  const tokens = (nodes: parse.Node[]): boolean => nodes.every(n => n.type === "div" || tokenValue(n, refs, tokens));
  return channels.length > 0 && tokens(channels);
}

function importPath(params: string) {
  const [source] = significant(parse(params).nodes);
  if (source?.type === "string") return source.value;
  if (source?.type !== "function" || source.value.toLowerCase() !== "url") return;
  const [url] = significant(source.nodes);
  if (url?.type === "word" || url?.type === "string") return url.value;
}

function inspectValue(
  property: string, value: string, definitions: Set<string>, theme: boolean, tokenRefs: Set<string>,
  ratios: Set<string>,
) {
  const parsed = parseDeclaration(value);
  const prop = property.toLowerCase().replace(/^-[a-z]+-/, ""); // -webkit- などを外す。--name は変わらない。
  const missing = new Set<string>();
  const checkLength = prop.startsWith("--") || spacing.test(prop);
  // グラデーションの中は、mask のように色を受け取らないプロパティでも色として調べる。
  const checkColor = prop.startsWith("--") || prop.endsWith("-color") ||
    colorProperties.has(prop) || border.test(prop) || /gradient\(/i.test(value);
  let invalidVar = false;
  let literal = !theme && fontProperty.test(prop) &&
    !tokenExpression(parsed.nodes, tokenRefs, prop === "font-size" || prop === "font" ? ratios : undefined);
  parsed.walk(node => {
    const word = node.value.toLowerCase();
    if (node.type === "function") {
      if (word === "url") return false;
      if (word === "var") {
        const [name, separator] = significant(node.nodes);
        if (name?.type !== "word" || !/^--.+/.test(name.value) ||
            (separator && (separator.type !== "div" || separator.value !== ","))) {
          invalidVar = true;
        } else if (!definitions.has(name.value)) {
          missing.add(name.value);
        }
      }
      if (!theme && colorFunction.test(word) && !tokenColor(node, tokenRefs)) literal = true;
    }
    if (theme || node.type !== "word") return;
    if (checkLength) {
      const unit = parse.unit(word);
      if (unit && (unit.unit === "px" || unit.unit === "rem")) literal = true;
    }
    // 色を受け取らないプロパティでも、色と分かる16進数は報告する。
    if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(word) || (checkColor && literalColor(word))) literal = true;
  });
  return { missing, literal, invalidVar, nodes: parsed.nodes };
}

/**
 * Web の CSS 宣言をファイル横断で検査する。入力不備と構文エラーは例外。
 * 定義の有無は渡された集合に限る。カスケードや計算後の値はブラウザで確認する。
 */
export function lintCssTokens({ themes = [], components, externals = [] }: CssTokenInput) {
  if (!components.length) throw new Error("少なくとも1つの部品CSSを指定してください。");
  const definitions = new Set<string>();
  const files = new Set<string>();
  const violations: CssTokenViolation[] = [];
  const sources = [...themes, ...components].map(({ file, css }, i) => {
    if (!file || files.has(resolve(file))) throw new Error(`CSSのファイル名が空または重複しています: ${file}`);
    files.add(resolve(file));
    const root = postcss.parse(css, { from: file, map: false });
    let hasDefinition = false;
    const define = (name: string) => {
      definitions.add(name);
      hasDefinition = true;
    };
    root.walkDecls(/^--/, decl => define(decl.prop));
    root.walkAtRules(/^property$/i, rule => define(rule.params.trim()));
    if (i < themes.length && !hasDefinition) throw new Error(`テーマにCSS変数がありません: ${file}`);
    return { file, root, theme: i < themes.length };
  });
  for (const name of externals) {
    if (!/^--[^\s,()*]+$/.test(name)) throw new Error(`外部変数名が不正です: ${name}`);
    definitions.add(name);
  }
  // 数値や文字列だけでは用途が分からない。フォントや色成分で使う部品変数だけを後で確認する。
  const tokenRefs = new Set<string>();
  const ratios = new Set<string>();
  const locals = new Map<string, { nodes: parse.Node[]; at: CssTokenViolation }[]>();
  let checkedComponent = false;
  for (const { file, root, theme } of sources) {
    let hasImport = false;
    // @import は追って読み込まない。対象を渡し忘れた場合は合格させない。
    root.walkAtRules(/^import$/i, rule => {
      hasImport = true;
      const path = importPath(rule.params);
      if (!path || !files.has(resolve(dirname(file), path))) {
        throw rule.error(`@import 先のCSSを入力に含めてください: ${rule.params}`);
      }
    });
    let hasDeclaration = false;
    root.walkDecls(decl => {
      hasDeclaration = true;
      const { line, column } = decl.source!.start!;
      const at = { file, line, column, property: decl.prop };
      const rule = decl.parent?.type === "atrule" ? decl.parent : undefined;
      const name = rule?.name.toLowerCase() === "property" && decl.prop === "initial-value"
        ? rule.params.trim() : decl.prop;
      const { missing, literal, invalidVar, nodes } = inspectValue(
        name, decl.value, definitions, theme || rule?.name.toLowerCase() === "font-face", tokenRefs, ratios,
      );
      if (invalidVar) throw decl.error("var() の変数名または区切りが不正です。");
      for (const token of missing) violations.push({ ...at, kind: "undefined", token });
      if (literal) {
        violations.push({ ...at, kind: "literal", token: decl.value });
      } else if (!theme && name.startsWith("--")) {
        const values = locals.get(name) ?? [];
        values.push({ nodes, at: { ...at, kind: "literal", token: decl.value } });
        locals.set(name, values);
      }
    });
    if (!theme && hasDeclaration) checkedComponent = true;
    // @import や @layer の文だけのファイルは、読み込む側として通す。宣言のないルールは検査できていない。
    const onlyStatements = hasImport && root.nodes.every(n => n.type === "comment" || (n.type === "atrule" && !n.nodes));
    if (!theme && !hasDeclaration && !onlyStatements) throw new Error(`部品CSSに検査できる宣言がありません: ${file}`);
  }
  if (!checkedComponent) throw new Error("部品CSSに検査できる宣言がありません。");
  // Set は走査中に見つかった別名も一度ずつ調べる。循環しても同じ名前を繰り返さない。
  // 同じ変数に両方の用途があれば、数値の直書きを許さない方で一度だけ検査する。
  for (const name of tokenRefs) {
    for (const { nodes, at } of locals.get(name) ?? []) {
      if (!tokenExpression(nodes, tokenRefs, ratios)) violations.push(at);
    }
  }
  for (const name of ratios) {
    if (tokenRefs.has(name)) continue;
    for (const { nodes, at } of locals.get(name) ?? []) {
      if (!tokenExpression(nodes, ratios, ratios) && !significant(nodes).every(n => mathTerm(n, ratios))) violations.push(at);
    }
  }
  return { passed: violations.length === 0, violations };
}
