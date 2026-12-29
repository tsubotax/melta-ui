/**
 * 色が、文書と手本のページで、トークンと決まりのとおりに使われているかの検査。ブラウザは使わない。
 *
 * 2026-07 に赤を 1 段濃くしたとき、契約と一部の部品・手本は直したが、残りの文書と手本に前の色が残った。
 * 同じことが起きたら気づけるように、状態の色（成功・警告・エラー）について次の 2 つを見る。
 * - 色・文字・アイコンの文書の表が、tokens.json と同じ
 * - 文書と手本に、tokens.json から無くなった色が残っていない
 *
 * 見本の濃さは、状態の色に限らず見る。決まりは foundations/accessibility.md の表（文字 4.5:1、アイコン 3:1）。
 * - 文書の見本: すべての色の文字と、入力欄に入れた文字・例の文字。アイコンは、アイコンだけで押せるものと、
 *   成功・警告・エラーの色のもの。マウスを乗せたときの色も見る
 * - 手本: 状態の色の文字だけ。ほかの色は、届かない所がまだ残っている（灰色の面の青いリンクなど）。
 *   色の値は、Melta のテーマのものを使う。主色を独自に決めたページでも、そのページの色は読まない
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
const TOKENS = JSON.parse(read("design/contracts/tokens.json"));
const status: Record<"success" | "warning" | "danger", Record<Role, Token>> = TOKENS.color.status;
/** 状態の色の色相（emerald・amber・red） */
const HUES = Object.values(status).map(({ base }) => base.tailwind.split("-")[0]);
/** 色の名前（red-600 など）か class（bg-red-600 など）が、状態の色か */
const isStatus = (name: string): boolean => HUES.includes(name.replace(/^(bg|text)-/, "").split("-")[0]);

/** class に書く色の名前（red-600 など）と、その値 */
const COLORS = new Map([
  ["white", "#ffffff"],
  ["black", "#000000"],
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

/**
 * el から外側へ順にたどって、kind（text- か bg-）で始まる class のうち、残りが isName に合う最初のもの。
 * over を渡すと、over とその外側の要素は、マウスが乗っているものとして、hover: の class を先に見る
 */
function nearest(
  el: HTMLElement,
  kind: string,
  isName: (name: string) => boolean,
  over: HTMLElement | null = null
): string | undefined {
  let hovered = false;
  for (let at: HTMLElement | null = el; at?.getAttribute; at = at.parentNode) {
    hovered ||= at === over;
    const classes = (at.getAttribute("class") ?? "").split(/\s+/);
    for (const prefix of hovered ? [`hover:${kind}`, kind] : [kind]) {
      const name = classes
        .filter((cls) => cls.startsWith(prefix))
        .map((cls) => cls.slice(prefix.length))
        .find(isName);
      if (name !== undefined) return name;
    }
  }
  return undefined;
}

/** el と、その外側の要素のうち、マウスを乗せると色が変わるもの */
function hoverables(el: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (let at: HTMLElement | null = el; at?.getAttribute; at = at.parentNode) {
    if (/(^|\s)hover:(placeholder:)?(text|bg|stroke|fill)-/.test(at.getAttribute("class") ?? "")) found.push(at);
  }
  return found;
}

/**
 * 文字の色。white/70 のように透けた色と、[#…] で書いた色も、文字の色とする。
 * この 2 つは濃さが決まらないので、その文字は見ない。text-sm/6 や text-[13px] は大きさなので、色としない
 */
const isTextColor = (name: string): boolean => COLORS.has(name.split("/")[0]) || /^\[(#|rgb|hsl|oklch)/.test(name);
/**
 * 面の色。red-500/[.12] のように透けた色、[#…] で書いた色、グラデーションも面とする。
 * この 3 つは濃さが決まらないので、その上に置いたものは見ない
 */
const isSurface = (name: string): boolean => COLORS.has(name) || /[/[]|^(gradient|linear|radial|conic)-/.test(name);

/** 文字の大きさの class（text-sm の sm など）と、その px。値はテーマから読む */
const SIZES = new Map(
  [...buildTailwind4Theme().matchAll(/--text-(\w+):\s*([\d.]+)rem;/g)].map((m) => [m[1], Number(m[2]) * 16] as const)
);
/** 文字の大きさの class なら、その px。text-sm/6 の行間は外して読む。text-[1rem] と text-[13px] も読む */
function sizeOf(name: string): number | undefined {
  const [size] = name.split("/");
  const written = size.match(/^\[([\d.]+)(rem|px)\]$/);
  if (written) return Number(written[1]) * (written[2] === "rem" ? 16 : 1);
  // テーマに無い text-4xl から上は、Tailwind の既定の 36px 以上
  return SIZES.get(size) ?? (/^[4-9]xl$/.test(size) ? 36 : undefined);
}
/** 文字の大きさの class か。text-[clamp(…)] のように px が読めない書き方も、大きさとする */
const isSize = (name: string): boolean => sizeOf(name) !== undefined || (name.startsWith("[") && !isTextColor(name));
/** 24px 以上の文字。px が読めない大きさは、小さいほうとして 4.5:1 で見る */
function isLarge(el: HTMLElement): boolean {
  const size = nearest(el, "text-", isSize);
  return size !== undefined && (sizeOf(size) ?? 0) >= 24;
}

/**
 * ブランドの基準色と白の組。4.50:1 の境界にあり（計算では 4.4999）、ブランドの色を優先して維持すると決めている
 * （DESIGN.md の「コントラストの既知境界」）。この組だけは、4.5:1 に届かなくても通す
 */
const BRAND: string = TOKENS.color.primary["500"].tailwind;
const isKept = (a: string, b: string): boolean => [a, b].includes(BRAND) && [a, b].includes("white");

/** 見える文字を持たない、押せるもの（button か a）。sr-only の文字と、アイコンの中の title は、見えないので数えない */
function pressableWithoutText(svg: HTMLElement): HTMLElement | null {
  const press = svg.closest("button") ?? svg.closest("a");
  if (!press) return null;
  const copy = parse(press.outerHTML);
  copy.querySelectorAll("svg, .sr-only").forEach((hidden) => hidden.remove());
  return copy.text.trim() === "" ? press : null;
}

/** アイコン（svg）と、その中の要素 */
const partsOf = (svg: HTMLElement): HTMLElement[] => [svg, ...svg.querySelectorAll("*")];

/** 文字の色で描くアイコンか。属性の currentColor と、class の stroke-current・fill-current を見る */
const usesTextColor = (svg: HTMLElement): boolean =>
  partsOf(svg).some(
    (part) =>
      [part.getAttribute("stroke"), part.getAttribute("fill")].includes("currentColor") ||
      /(^|\s)(stroke|fill)-current(\s|$)/.test(part.getAttribute("class") ?? "")
  );

/**
 * アイコンの線や塗りに、class で直接付けた色（stroke-slate-400 など）。属性の currentColor より、こちらが効く。
 * hovered なら、マウスを乗せたときの色（hover:stroke-*）を先に見る。stroke-2（線の太さ）などは、色としない
 */
function writtenIconColor(svg: HTMLElement, hovered: boolean): string | undefined {
  const classes = partsOf(svg).flatMap((part) => (part.getAttribute("class") ?? "").split(/\s+/));
  for (const prefix of hovered ? ["hover:stroke-", "hover:fill-", "stroke-", "fill-"] : ["stroke-", "fill-"]) {
    const name = classes
      .filter((cls) => cls.startsWith(prefix))
      .map((cls) => cls.slice(prefix.length))
      .find(isTextColor);
    if (name !== undefined) return name;
  }
  return undefined;
}

/** 色を、自分の class に書いているか。文字の色と面の色を、マウスを乗せたときのものも含めて見る */
const writesColor = (el: HTMLElement): boolean =>
  (el.getAttribute("class") ?? "").split(/\s+/).some((cls) => {
    const [, kind, name] = cls.match(/^(?:hover:)?(text|bg)-(.+)$/) ?? [];
    return kind === "text" ? isTextColor(name) : kind === "bg" && isSurface(name);
  });

/** 入力欄の例の文字の色。入力欄そのものの class だけを見る。over が入力欄なら、hover: の class を先に見る */
function exampleColor(el: HTMLElement, over: HTMLElement | null): string | undefined {
  const classes = (el.getAttribute("class") ?? "").split(/\s+/);
  for (const prefix of over === el ? ["hover:placeholder:text-", "placeholder:text-"] : ["placeholder:text-"]) {
    const name = classes
      .filter((cls) => cls.startsWith(prefix))
      .map((cls) => cls.slice(prefix.length))
      .find(isTextColor);
    if (name !== undefined) return name;
  }
  return undefined;
}

/** 見るもの。all は、すべての色の文字・入力欄の文字・アイコン。status は、状態の色の文字だけ */
type Scope = "all" | "status";

/**
 * 後ろの面との差が、決まりに届かないもの。「文字: 色 / 面の色」の形で返す。
 * - 文字は 4.5:1。24px 以上は 3:1。太字は 14pt（約 18.67px）から 3:1 でよいが、太さは見ず、24px 未満は 4.5:1 で見る。
 * - 入力欄は、入れた文字を、文字と同じ決まりで見る。例の文字は、大きさによらず 4.5:1 で見て、
 *   色を書いていないものも返す（書かないと、Tailwind CSS 3 と 4 で色が変わる）
 * - アイコンは 3:1。見るのは、アイコンだけで押せるものと、成功・警告・エラーの色のもの。
 *   ほかのアイコン（文字と並んだ飾りなど）は見ない。色は、線や塗りに class で直接付けたもの（stroke-slate-400 など）が
 *   あればその色、無ければ文字の色とする。色を自分で持つアイコン（fill="#…" など）は見ない
 *
 * 見るのは、class に名前で書いた色だけ。面は、いちばん近い親の bg-* を使い、無ければ白とする。
 * 普段の色と、マウスを乗せたときの色（hover:）を見る。ダークモード（dark:）と、focus: や active: などのほかの状態は見ない。
 * 文字の大きさは、普段の状態で決める。マウスを乗せると大きさが変わる書き方（hover:text-sm など）は見ない。
 * 押せない部品と、押せない入力欄のラベルは、決まりの対象外なので見ない。
 */
function thin(html: string, scope: Scope): string[] {
  const root = parse(html);
  const found: string[] = [];
  const offIds = new Set(root.querySelectorAll("[disabled][id]").map((field) => field.getAttribute("id")));
  const isOff = (el: HTMLElement): boolean => {
    if (el.closest("[disabled]") || el.closest('[aria-disabled="true"]')) return true;
    const label = el.closest("label");
    if (!label) return false;
    const target = label.getAttribute("for");
    return label.querySelector("[disabled]") !== null || (target !== undefined && offIds.has(target));
  };
  const any = (): boolean => true;
  const inherited = (el: HTMLElement) => (over: HTMLElement | null) => nearest(el, "text-", isTextColor, over) ?? "body";
  /**
   * el の色と後ろの面の差が need に届かなければ、name を付けて返す。色が無ければ、そのことを返す。
   * 普段と、マウスを乗せたときを見る。乗せたときは、el に乗せた場合と、外側の要素だけに乗せた場合を、それぞれ見る。
   * 表の行に乗せると、行の面は変わり、行の中のリンクは普段の色のまま、という組があるため
   */
  const look = (
    el: HTMLElement,
    name: string,
    need: number,
    wanted: (color: string) => boolean,
    colorOf: (over: HTMLElement | null) => string | undefined = inherited(el)
  ): void => {
    for (const over of [null, ...hoverables(el)]) {
      const color = colorOf(over);
      const surface = nearest(el, "bg-", isSurface, over) ?? "white";
      if (color === undefined) found.push(`${name}: 色の指定が無い`);
      // 透けた色と透けた面は、下にあるもので濃さが変わるので見ない
      else if (!wanted(color) || !COLORS.has(color) || !COLORS.has(surface) || isKept(color, surface)) continue;
      else if (contrast(COLORS.get(color)!, COLORS.get(surface)!) < need) found.push(`${name}: ${color} / ${surface}`);
    }
  };

  for (const el of root.querySelectorAll("*")) {
    if (isOff(el)) continue;
    const tag = el.rawTagName.toLowerCase();
    const wanted = scope === "all" ? any : isStatus;
    if (tag === "svg") {
      // 色を自分で持つアイコン（fill="#…" など）は、class から色が分からないので見ない
      if (scope !== "all" || !(usesTextColor(el) || writtenIconColor(el, false))) continue;
      const press = pressableWithoutText(el);
      const label = press?.getAttribute("aria-label") ?? el.getAttribute("aria-label");
      const color = (over: HTMLElement | null) => writtenIconColor(el, over === el) ?? inherited(el)(over);
      look(el, label ? `アイコン（${label}）` : "アイコン", 3, press ? any : isStatus, color);
      continue;
    }
    const hasText = el.childNodes.some((node) => node.nodeType === NodeType.TEXT_NODE && node.text.trim() !== "");
    // 入力欄の中の文字は、下で入力欄の色として見る。選択肢（option）に自分の色を書いたものだけ、ここで見る
    const inField = el.closest("select, textarea") !== null;
    if (hasText && !el.closest("svg, script, style, .sr-only") && (!inField || (tag === "option" && writesColor(el)))) {
      look(el, el.text.trim().replace(/\s+/g, " "), isLarge(el) ? 3 : 4.5, wanted);
    }
    // チェックボックスなどの text-* は、文字の色ではないので見ない
    const shows = tag === "select" || tag === "textarea" || tag === "input";
    if (!shows || /^(checkbox|radio|hidden|range|file|color|image)$/.test(el.getAttribute("type") ?? "")) continue;
    const example = (el.getAttribute("placeholder") ?? "").trim();
    const value = (tag === "input" ? el.getAttribute("value") ?? "" : el.text).trim().replace(/\s+/g, " ");
    look(el, `入力欄の文字（${value || example}）`, isLarge(el) ? 3 : 4.5, wanted);
    if (scope === "all" && tag !== "select" && example !== "") {
      look(el, `例の文字（${example}）`, 4.5, any, (over) => exampleColor(el, over));
    }
  }
  return [...new Set(found)];
}

test.describe("見本と手本の濃さ", () => {
  test("文書の見本: 届かない文字・例の文字・アイコンが 1 つも無い", () => {
    const samples = DOCS.flatMap((path) =>
      codeBlocks(read(path))
        .filter(({ lang }) => lang === "html")
        .map(({ line, code }) => ({ place: `${path}:${line}`, html: code }))
    );
    expect(samples.length).toBeGreaterThan(150);
    expect(
      samples.flatMap(({ place, html }) => thin(html, "all").map((text) => `${place} ${text}`)),
      "文字は 4.5:1、アイコンは 3:1 以上にする（foundations/accessibility.md）。面の色を書いていない見本は、白い面として見る。わざと悪い見本を載せるなら、```html ではなく ```text に書く"
    ).toEqual([]);
  });

  test("手本: 届かない状態の色の文字が 1 つも無い", () => {
    expect(EXAMPLES.length).toBeGreaterThan(10);
    expect(
      EXAMPLES.flatMap((path) => thin(read(path), "status").map((text) => `${path} ${text}`)),
      "tokens.json の文字の色に合わせる"
    ).toEqual([]);
  });

  /** [書いたもの, HTML, 見つかるもの, 見るもの（書かなければ all）] */
  const cases: [string, string, string[], Scope?][] = [
    ["白い面に置いた、薄い成功の文字", '<p class="text-emerald-600">完了</p>', ["完了: emerald-600 / white"]],
    ["薄い赤の面に置いた、白い面用の赤", '<div class="bg-red-50"><b class="text-red-600">3</b></div>', ["3: red-600 / red-50"]],
    ["色を親に付けた文字", '<label class="text-red-500">名前 <span>必須</span></label>', ["名前 必須: red-500 / white", "必須: red-500 / white"]],
    ["マウスを乗せると、面が薄い赤になる文字", '<button class="text-red-600 hover:bg-red-50">削除</button>', ["削除: red-600 / red-50"]],

    ["白い面に置いた、エラーの文字", '<p class="text-red-600">入力してください</p>', []],
    ["薄い赤の面に置いた、濃い赤の文字", '<button class="text-red-700 hover:bg-red-50">削除</button>', []],
    ["アイコンと、本文の色に戻した文字", '<p class="text-amber-600"><svg><title>注意</title></svg><b class="text-body">注意</b></p>', []],
    ["透けた面に置いた文字", '<p class="bg-slate-900/80 text-red-300">通信が切れました</p>', []],
    ["26px の数字", '<p class="text-2xl text-emerald-600">98%</p>', []],
    ["押せないボタン", '<button class="text-red-500" disabled>削除</button>', []],

    // 状態の色のほかの文字
    ["白い面に置いた、薄い灰色の文字", '<button class="text-slate-400 hover:text-slate-600">いいね</button>', ["いいね: slate-400 / white"]],
    ["黄色の面に置いた、白い文字", '<button class="bg-amber-600 text-white">離れる</button>', ["離れる: white / amber-600"]],
    ["マウスを乗せると面が薄い青になる、青い文字", '<button class="text-primary-500 hover:bg-primary-50">フォロー</button>', ["フォロー: primary-500 / primary-50"]],
    ["薄い灰色の面に置いた、灰色の番号", '<span class="bg-slate-100 text-slate-500">3</span>', ["3: slate-500 / slate-100"]],
    ["青いボタンの白い文字（維持すると決めた 4.50:1）", '<button class="bg-primary-500 text-white">保存する</button>', []],
    ["白い面の青い文字（維持すると決めた 4.50:1）", '<a class="text-primary-500">詳細を見る</a>', []],
    ["押せない入力欄の、for でつないだラベル", '<label for="plan" class="text-slate-400">プラン</label><input id="plan" disabled>', []],
    ["押せないチェックボックスを包むラベル", '<label><input type="checkbox" disabled><span class="text-slate-400">通知</span></label>', []],
    ["グラデーションの面に置いた文字", '<p class="bg-gradient-to-r text-white">特集</p>', []],
    ["読み上げ用の文字", '<p class="text-white"><span class="sr-only">新着</span></p>', []],
    ["濃い面に置いた、透けた白い文字", '<div class="bg-slate-900"><p class="text-white/70">夜間の受付</p></div>', []],
    ["大きさと行間をまとめて書いた、薄い灰色の文字", '<div class="text-slate-400"><p class="text-sm/6">夜間の受付</p></div>', ["夜間の受付: slate-400 / white"]],
    ["24px 以上でも、3:1 に届かない文字", '<p class="text-3xl text-slate-300">0</p>', ["0: slate-300 / white"]],
    ["大きさと行間をまとめて書いた、26px の数字", '<p class="text-2xl/8 text-emerald-600">98%</p>', []],
    ["大きい見出しの中の、小さい文字", '<h2 class="text-2xl"><span class="text-sm/6 text-emerald-600">補足</span></h2>', ["補足: emerald-600 / white"]],
    ["テーマに無い、36px の数字", '<p class="text-4xl text-emerald-600">98%</p>', []],
    ["28px と直接書いた数字", '<p class="text-[28px] text-emerald-600">98%</p>', []],
    [
      "大きい見出しの中の、px が読めない大きさの文字",
      '<h2 class="text-3xl"><span class="text-[clamp(1rem,2vw,1.25rem)] text-emerald-600">補足</span></h2>',
      ["補足: emerald-600 / white"],
    ],
    ["大きい見出しの中の、16px のボタン", '<div class="text-3xl"><button class="text-[1rem] text-amber-600">再試行</button></div>', ["再試行: amber-600 / white"]],
    [
      "行に乗せると面が変わる、行の中の青いリンク",
      '<table><tr class="hover:bg-gray-50"><td><a class="text-primary-500 hover:text-primary-700">詳細</a></td></tr></table>',
      ["詳細: primary-500 / gray-50"],
    ],
    [
      "行に乗せると面が変わる、行の中の濃い青のリンク",
      '<table><tr class="hover:bg-gray-50"><td><a class="text-primary-600 hover:text-primary-700">詳細</a></td></tr></table>',
      [],
    ],

    // アイコン
    [
      "アイコンだけのボタンの、薄いアイコン",
      '<div class="bg-emerald-50"><button aria-label="閉じる" class="text-emerald-400 hover:text-emerald-600"><svg fill="currentColor"></svg></button></div>',
      ["アイコン（閉じる）: emerald-400 / emerald-50"],
    ],
    [
      "マウスを乗せたときだけ薄い、アイコンだけのボタン",
      '<span class="bg-amber-50"><button aria-label="削除" class="text-amber-700 hover:text-amber-600 hover:bg-amber-100"><svg stroke="currentColor"></svg></button></span>',
      ["アイコン（削除）: amber-600 / amber-100"],
    ],
    [
      "読み上げ用の文字だけを持つボタンの、薄いアイコン",
      '<button class="text-slate-300"><span class="sr-only">閉じる</span><svg stroke="currentColor"></svg></button>',
      ["アイコン: slate-300 / white"],
    ],
    ["状態を伝える、薄いアイコン", '<div class="bg-red-50"><svg class="text-red-400" stroke="currentColor"></svg></div>', ["アイコン: red-400 / red-50"]],
    [
      "アイコンだけのボタンの、濃いアイコン",
      '<div class="bg-amber-50"><button aria-label="閉じる" class="text-amber-600 hover:text-amber-700"><svg fill="currentColor"></svg></button></div>',
      [],
    ],
    ["文字と並んだ、飾りの薄いアイコン", '<th class="bg-gray-50 text-slate-500">作成日 <svg class="text-slate-300" stroke="currentColor"></svg></th>', []],
    ["色を自分で持つアイコン", '<button aria-label="ホーム" class="text-slate-300"><svg><path fill="#2b70ef"/></svg></button>', []],
    [
      "太さだけを class で付けた、薄いアイコン",
      '<button aria-label="閉じる" class="text-slate-400"><svg fill="none" stroke="currentColor" class="stroke-2"></svg></button>',
      ["アイコン（閉じる）: slate-400 / white"],
    ],
    [
      "class で線に直接付けた、薄い色のアイコン",
      '<button aria-label="閉じる"><svg fill="none" stroke="currentColor" class="stroke-slate-400"></svg></button>',
      ["アイコン（閉じる）: slate-400 / white"],
    ],
    [
      "薄い文字の色の中で、class で線に濃い色を付けたアイコン",
      '<button aria-label="閉じる" class="text-slate-400"><svg stroke="currentColor" class="stroke-slate-700"></svg></button>',
      [],
    ],
    [
      "マウスを乗せると線が薄くなるアイコン",
      '<button aria-label="閉じる"><svg stroke="currentColor" class="stroke-slate-600 hover:stroke-slate-300"></svg></button>',
      ["アイコン（閉じる）: slate-300 / white"],
    ],
    [
      "一重引用符で書いた fill-current の、薄いアイコン",
      "<button aria-label='閉じる' class='text-slate-400'><svg class='fill-current'><path d='M0 0h10v10H0z'/></svg></button>",
      ["アイコン（閉じる）: slate-400 / white"],
    ],
    [
      "class の fill-current で色を受け継ぐ、薄いアイコン",
      '<button aria-label="閉じる" class="text-slate-400"><svg class="fill-current"><path d="M0 0h10v10H0z"/></svg></button>',
      ["アイコン（閉じる）: slate-400 / white"],
    ],
    ["aria-disabled の項目と、その中のアイコン", '<a aria-disabled="true" class="text-slate-400"><svg stroke="currentColor"></svg>管理者設定</a>', []],

    // 入力欄に入れた文字
    ["入力欄に入れた、薄い文字", '<input type="email" value="invalid-email" class="text-slate-400">', ["入力欄の文字（invalid-email）: slate-400 / white"]],
    ["テキストエリアに入れた、薄い文字", '<textarea class="text-slate-400">ご意見</textarea>', ["入力欄の文字（ご意見）: slate-400 / white"]],
    ["選択肢の、薄い文字", '<select class="text-slate-400"><option>東京</option></select>', ["入力欄の文字（東京）: slate-400 / white"]],
    [
      "選択肢に自分で付けた、薄い色",
      '<select multiple class="bg-white text-slate-900"><option class="text-emerald-600">完了</option></select>',
      ["完了: emerald-600 / white"],
    ],
    [
      "選択肢に自分で付けた、薄い赤の面",
      '<select multiple class="bg-white text-red-600"><option class="bg-red-50">要確認</option></select>',
      ["要確認: red-600 / red-50"],
    ],
    ["入力欄に入れた、本文の色の文字", '<input value="山田" class="bg-white">', []],
    ["チェックボックスの色", '<input type="checkbox" class="text-primary-300">', []],

    // 入力欄の例の文字
    ["色を書いていない、例の文字", '<input placeholder="東京、京都...">', ["例の文字（東京、京都...）: 色の指定が無い"]],
    ["薄い、例の文字", '<input placeholder="タグを入力" class="placeholder:text-slate-400">', ["例の文字（タグを入力）: slate-400 / white"]],
    ["濃い、例の文字", '<input placeholder="タグを入力" class="placeholder:text-slate-500">', []],
    ["透けた色の、例の文字", '<input placeholder="タグを入力" class="placeholder:text-slate-900/60">', []],
    ["押せない入力欄の、例の文字", '<input placeholder="タグを入力" disabled>', []],
    [
      "マウスを乗せると面が薄い灰色になる入力欄の、例の文字",
      '<input placeholder="検索" class="placeholder:text-slate-500 hover:bg-slate-100">',
      ["例の文字（検索）: slate-500 / slate-100"],
    ],
    [
      "マウスを乗せると薄くなる、例の文字",
      '<input placeholder="検索" class="placeholder:text-slate-500 hover:placeholder:text-slate-400">',
      ["例の文字（検索）: slate-400 / white"],
    ],
    ["主色の、例の文字（維持すると決めた 4.50:1）", '<input placeholder="検索" class="bg-white placeholder:text-primary-500">', []],

    // 手本は、状態の色の文字だけを見る
    ["手本の、状態の色の薄い文字", '<p class="text-emerald-600">完了</p>', ["完了: emerald-600 / white"], "status"],
    ["手本の、状態の色でない薄い文字", '<p class="text-slate-400">¥38,000</p>', [], "status"],
    [
      "手本の、アイコンと例の文字",
      '<button aria-label="閉じる" class="text-slate-300"><svg stroke="currentColor"></svg></button><input placeholder="検索">',
      [],
      "status",
    ],
  ];

  for (const [name, html, texts, scope = "all"] of cases) {
    test(`${texts.length > 0 ? "見つける" : "止めない"}: ${name}`, () => {
      expect(thin(html, scope)).toEqual(texts);
    });
  }
});
