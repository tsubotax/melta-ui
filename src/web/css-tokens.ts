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
// before・after・start・end は -webkit-border-start など、接頭辞付きの古い書き方。
const border = /^border(?:-(?:block|inline)(?:-(?:start|end))?|-(?:top|right|bottom|left|before|after|start|end))?$/;
const colorFunction = /^(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color|device-cmyk)$/i;
const fontProperty = /^font(?:-(?:size|weight|family))?$/;
const cssWide = /^(?:inherit|initial|unset|revert|revert-layer)$/i;
// 「solid#fff」や「0%#fff」は、空白がなくても # から色になる。パーサーは1語で返すので、語の途中も探す。\# は名前の一部。
const hexColor = /(?<!\\)#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])/;

// 色名と16進数だけを直書きとする。transparent、currentColor、強制カラーのシステム色はそのまま使える。
function literalColor(word: string) {
  return word.startsWith("#") || Object.hasOwn(colors, word.toLowerCase());
}

function significant(nodes: parse.Node[]) {
  return nodes.filter(n => n.type !== "space" && n.type !== "comment");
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

// var() の変数名、区切り、代替値を返す。ほかの値なら undefined。
function varArgs(node: parse.Node | undefined) {
  return node?.type === "function" && node.value.toLowerCase() === "var" ? significant(node.nodes) : undefined;
}

function isMath(node: parse.Node): node is parse.FunctionNode {
  return node.type === "function" && mathFunction.test(node.value);
}

// 数値だけの計算はトークンにならない。変数がどれも代替値に置き換わっても、変数か元の色成分が残る式だけを通す。
function usesToken(nodes: parse.Node[]): boolean {
  return nodes.some(n => {
    const args = varArgs(n);
    if (args) return args.length < 3 || usesToken(args.slice(2));
    return n.type === "function" ? usesToken(n.nodes) : n.type === "word" && channelName.test(n.value);
  });
}

/**
 * 変数を使う場所。直接書いてよい値が場所ごとに違う。
 * face は書体と太さ、font は文字サイズと一括指定、ratio はその式の中。color は色関数、channel はその式の中。
 */
type Place = "face" | "font" | "ratio" | "color" | "channel";
type Uses = Record<Place, Set<string>>;

/** 元の並びと、代替値を1つだけ var() の位置に直接書いた並びを返す。式の中の代替値も展開する。 */
function forms(nodes: parse.Node[]): parse.Node[][] {
  const options = significant(nodes).map((n): parse.Node[][] => {
    if (n.type !== "function") return [[n]];
    const args = varArgs(n);
    if (!args) return forms(n.nodes).map(inner => [{ ...n, nodes: inner }]);
    return [[n], ...(args.length > 2 ? forms(args.slice(2)) : [])];
  });
  const plain = options.map(([first]) => first);
  return [plain.flat(), ...options.flatMap((option, i) =>
    option.slice(1).map(form => [...plain.slice(0, i), form, ...plain.slice(i + 1)].flat())
  )];
}

/** その場所に書いてよい値かを調べる。代替値にも同じ条件を当てはめる。 */
function fits(place: Place, nodes: parse.Node[], uses: Uses) {
  return forms(nodes).every(args => allowed(place, args, uses));
}

// 使った変数は uses に集め、部品内の定義を後で調べる。
function allowed(place: Place, args: parse.Node[], uses: Uses): boolean {
  // 空の値と inherit などは、値を直書きしたことにならない。
  if (!args.length || (args.length === 1 && args[0].type === "word" && cssWide.test(args[0].value))) return true;
  const variable = (n: parse.Node) => {
    const name = varArgs(n)?.[0];
    if (name) uses[place].add(name.value);
    return !!name;
  };
  const derived = (n: parse.Node, inner: Place) => isMath(n) && usesToken(n.nodes) && allowed(inner, n.nodes, uses);
  if (place === "face" || place === "font") {
    return args.some(n => n.type === "function") && args.every(n =>
      n.type === "div" ? /^[,/]$/.test(n.value) : variable(n) || (place === "font" && derived(n, "ratio"))
    );
  }
  if (place === "color") {
    const channels = colorChannels(args);
    return channels.length > 0 && channels.every(n =>
      n.type === "word" ? channelName.test(n.value) : variable(n) || derived(n, "channel")
    );
  }
  // 式の中では単位なしの数値も使える。色の式では、% や deg の増減と元の色成分も使える。
  return args.every(n => n.type === "div" || variable(n) || (isMath(n) && allowed(place, n.nodes, uses)) ||
    (n.type === "word" && (/^[+*/-]$/.test(n.value) || Number.isFinite(Number(n.value)) ||
      (place === "channel" && (channelName.test(n.value) || !!parse.unit(n.value))))));
}

// 色関数の引数から、元の色、色空間、透明度を除いた成分を返す。元の色が直書きなら空になる。
function colorChannels(args: parse.Node[]) {
  let start = 0;
  if (args[0]?.value.toLowerCase() === "from") {
    const base = args[1];
    if (!(base?.type === "word" ? !literalColor(base.value) : varArgs(base))) return [];
    start = 2;
  }
  // color(display-p3 …) の色空間。数値と成分名のどちらでもない語で見分ける。
  const space = args[start];
  if (space?.type === "word" && !channelName.test(space.value) && !parse.unit(space.value)) start++;
  // rgb(var(--channels) / .5) と rgba(var(--channels), .5) の両方に対応。
  // カンマ記法は「チャンネル一式とα」か「3成分とα」の末尾だけが透明度。
  let end = args.findIndex(n => n.type === "div" && n.value === "/");
  if (end < 0) {
    end = args.length;
    if ((end === 3 || end === 7) && args[end - 2].type === "div" && args[end - 2].value === ",") end -= 2;
  }
  return args.slice(start, end).filter(n => n.type !== "div");
}

function importPath(params: string) {
  const [source] = significant(parse(params).nodes);
  if (source?.type === "string") return source.value;
  if (source?.type !== "function" || source.value.toLowerCase() !== "url") return;
  const [url] = significant(source.nodes);
  if (url?.type === "word" || url?.type === "string") return url.value;
}

function inspectValue(
  property: string, value: string, definitions: Set<string>, theme: boolean, uses: Uses,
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
    !fits(prop === "font-size" || prop === "font" ? "font" : "face", parsed.nodes, uses);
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
      if (!theme && colorFunction.test(word) && !fits("color", node.nodes, uses)) literal = true;
    }
    if (theme || node.type !== "word") return;
    if (checkLength) {
      const unit = parse.unit(word);
      if (unit && (unit.unit === "px" || unit.unit === "rem")) literal = true;
    }
    // 色を受け取らないプロパティでも、色と分かる16進数は報告する。
    if (hexColor.test(word) || (checkColor && literalColor(word))) literal = true;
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
  const font = new Set<string>();
  const color = new Set<string>(); // 色の式に使う変数にも、成分と同じ条件を当てはめる。
  const uses: Uses = { face: font, font, ratio: new Set(), color, channel: color };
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
        name, decl.value, definitions, theme || rule?.name.toLowerCase() === "font-face", uses,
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
  // 複数の場所で使う変数も、報告は定義ごとに1件にする。
  const indirect = new Set<CssTokenViolation>();
  for (const place of ["font", "ratio", "color"] as const) {
    for (const name of uses[place]) {
      for (const { nodes, at } of locals.get(name) ?? []) {
        if (!fits(place, nodes, uses)) indirect.add(at);
      }
    }
  }
  violations.push(...indirect);
  return { passed: violations.length === 0, violations };
}
