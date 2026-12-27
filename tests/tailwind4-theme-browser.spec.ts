/**
 * Tailwind CSS 4 用テーマ（web/theme.css）を、実ブラウザで確かめる。
 *
 * tailwind4-theme.spec.ts は出てきた CSS の形を見る。ここでは、その CSS を読んだ
 * ブラウザが実際にどう描くか（計算後の値と、強制カラーでのフォーカスの印）を見る。
 * どの検査も「テーマなし」を対照に置き、テーマの有無を見分けられることを確かめる。
 *
 * 文書（foundations/theme.md）のダークモードの CSS も、見本の HTML と一緒に読み込んで、
 * OS の設定と data-theme のどの組み合わせでも、全部の色がそろって切り替わることを見る。
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import postcss, { type Root } from "postcss";
import { buildTailwind4Theme } from "../scripts/design/export-tailwind4-theme.js";
import { contractSamples } from "./support/contract-samples.js";
import { darkModeSample } from "./support/doc-samples.js";
import { classesIn, createTailwind4Compiler } from "./support/tailwind4-compile.js";

const theme = buildTailwind4Theme();

async function open(page: Page, html: string, withTheme: boolean): Promise<void> {
  const compiler = await createTailwind4Compiler(withTheme ? theme : null);
  await page.setContent(`<!doctype html><html lang="ja"><body>${html}</body></html>`);
  await page.addStyleTag({ content: compiler.build(classesIn(html)) });
}

const VALUES = `
  <main>
    <p id="plain">class の無い文字</p>
    <h3 id="heading">class の無い見出し</h3>
    <p id="body-text" class="text-base">本文</p>
    <p id="label" class="text-xxs">最小ラベル</p>
    <button id="button" class="h-10 px-4">ボタン</button>
    <button id="disabled" class="h-10 px-4" disabled>無効なボタン</button>
    <div id="card" class="shadow-sm">カード</div>
    <div id="raised" class="shadow-md">浮いたカード</div>
    <span id="success" class="text-emerald-400">成功</span>
    <span id="brand" class="bg-primary-500">ブランド</span>
  </main>`;

test.describe("Tailwind CSS 4 用テーマ（実ブラウザ）: CDN の見本と同じ値で描く", () => {
  test("テーマあり: 文字・色・影・カーソルが見本の値になる", async ({ page }) => {
    await open(page, VALUES, true);

    // 本文は 18px / 行間 2.0、最小ラベルは 10px / 1.4
    await expect(page.locator("#body-text")).toHaveCSS("font-size", "18px");
    await expect(page.locator("#body-text")).toHaveCSS("line-height", "36px");
    await expect(page.locator("#label")).toHaveCSS("font-size", "10px");
    await expect(page.locator("#label")).toHaveCSS("line-height", "14px");
    await expect(page.locator("body")).toHaveCSS("font-family", /^Inter, "Hiragino Sans"/);

    // class の無い文字: 字間は 0.02em、行間は Tailwind の既定の 1.5（CDN の見本と同じ）
    await expect(page.locator("#plain")).toHaveCSS("letter-spacing", "0.32px");
    await expect(page.locator("#plain")).toHaveCSS("line-height", "24px");
    // 見出し: 行間 1.4、字間 0.01em
    await expect(page.locator("#heading")).toHaveCSS("line-height", "22.4px");
    await expect(page.locator("#heading")).toHaveCSS("letter-spacing", "0.16px");

    // 標準色は Tailwind CSS 3 の値（emerald-400 = #34d399）
    await expect(page.locator("#success")).toHaveCSS("color", "rgb(52, 211, 153)");
    await expect(page.locator("#brand")).toHaveCSS("background-color", "rgb(43, 112, 239)");

    // 影: shadow-sm は薄い 1 層、shadow-md は Tailwind 標準の 2 層
    await expect(page.locator("#card")).toHaveCSS(
      "box-shadow",
      /rgba\(0, 0, 0, 0\.05\) 0px 1px 2px 0px$/
    );
    await expect(page.locator("#raised")).toHaveCSS(
      "box-shadow",
      /rgba\(0, 0, 0, 0\.1\) 0px 4px 6px -1px, rgba\(0, 0, 0, 0\.1\) 0px 2px 4px -2px$/
    );

    // ボタンは pointer。無効なボタンは対象外
    await expect(page.locator("#button")).toHaveCSS("cursor", "pointer");
    await expect(page.locator("#disabled")).toHaveCSS("cursor", "default");
  });

  test("テーマなし（対照）: Tailwind CSS 4 の既定で描かれ、見本の値にならない", async ({ page }) => {
    await open(page, VALUES, false);
    await expect(page.locator("#body-text")).toHaveCSS("font-size", "16px");
    await expect(page.locator("#body-text")).toHaveCSS("line-height", "24px");
    await expect(page.locator("#plain")).toHaveCSS("letter-spacing", "normal");
    await expect(page.locator("#success")).not.toHaveCSS("color", "rgb(52, 211, 153)");
    await expect(page.locator("#brand")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator("#card")).toHaveCSS("box-shadow", /rgba\(0, 0, 0, 0\.1\) 0px 1px 3px 0px/);
    await expect(page.locator("#button")).toHaveCSS("cursor", "default");
  });
});

// フォーカスの印。melta の部品は focus:outline-none + focus:ring-2 で書かれている
const FOCUS = `
  <main class="p-6 space-y-6">
    <input id="input" aria-label="通常の入力欄" class="border border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500/50">
    <button id="explicit-inset" class="outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2">内側の枠を明示</button>
    <button id="ring-inset" class="focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-inset">ring-inset</button>
    <button id="explicit-wide" class="outline-none focus-visible:outline-solid focus-visible:outline-4 focus-visible:outline-offset-4">太さと位置を明示</button>
    <button id="explicit-dashed" class="outline-none focus-visible:outline-dashed focus-visible:outline-2">線種を明示</button>
    <button id="plain">outline-none を使わない</button>
  </main>`;

/** Tab キーで id の要素まで進む（キーボードの操作でないと :focus-visible が立たない） */
async function tabTo(page: Page, id: string): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if ((await page.evaluate(() => document.activeElement?.id)) === id) break;
  }
  await expect(page.locator(`#${id}`)).toBeFocused();
}

async function outlineOf(page: Page, id: string): Promise<{ style: string; width: string; offset: string }> {
  return page.locator(`#${id}`).evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: s.outlineWidth, offset: s.outlineOffset };
  });
}

test.describe("Tailwind CSS 4 用テーマ（実ブラウザ）: 強制カラーでのフォーカスの印", () => {
  test("テーマあり: outline-none の要素に outline が戻り、明示した太さと位置はそのまま", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await open(page, FOCUS, true);

    await tabTo(page, "input");
    await expect(page.locator("#input")).toHaveCSS("outline-style", "solid");
    await expect(page.locator("#input")).toHaveCSS("outline-width", "2px");
    await expect(page.locator("#input")).toHaveCSS("outline-offset", "2px");

    // 利用先が書いた -outline-offset-2 が勝つ（テーマが外側へ押し出さない）
    await tabTo(page, "explicit-inset");
    await expect(page.locator("#explicit-inset")).toHaveCSS("outline-style", "solid");
    await expect(page.locator("#explicit-inset")).toHaveCSS("outline-width", "2px");
    await expect(page.locator("#explicit-inset")).toHaveCSS("outline-offset", "-2px");

    // ring-inset の要素は内側に描く（overflow-hidden の親に切り取られない）
    await tabTo(page, "ring-inset");
    await expect(page.locator("#ring-inset")).toHaveCSS("outline-style", "solid");
    await expect(page.locator("#ring-inset")).toHaveCSS("outline-offset", "-2px");

    await tabTo(page, "explicit-wide");
    await expect(page.locator("#explicit-wide")).toHaveCSS("outline-width", "4px");
    await expect(page.locator("#explicit-wide")).toHaveCSS("outline-offset", "4px");

    // 線種は実線にそろえる（outline-none と見分けられないので、線種までは残さない）
    await tabTo(page, "explicit-dashed");
    await expect(page.locator("#explicit-dashed")).toHaveCSS("outline-style", "solid");
    await expect(page.locator("#explicit-dashed")).toHaveCSS("outline-width", "2px");

    // outline-none を使わない要素には触らない（テーマなしのときと同じ、ブラウザ既定のフォーカスリング）
    await tabTo(page, "plain");
    const withTheme = await outlineOf(page, "plain");
    await open(page, FOCUS, false);
    await tabTo(page, "plain");
    expect(withTheme).toEqual(await outlineOf(page, "plain"));
    expect(withTheme.style).not.toBe("none");
  });

  test("テーマなし（対照）: 強制カラーでは outline-none の要素からフォーカスの印が消える", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await open(page, FOCUS, false);
    await tabTo(page, "input");
    await expect(page.locator("#input")).toHaveCSS("outline-style", "none");
    await tabTo(page, "ring-inset");
    await expect(page.locator("#ring-inset")).toHaveCSS("outline-style", "none");
    // 利用先が書いた線種は、テーマが無ければそのまま出る
    await tabTo(page, "explicit-dashed");
    await expect(page.locator("#explicit-dashed")).toHaveCSS("outline-style", "dashed");
  });

  test("テーマあり・通常表示: outline は出さず、ring だけで示す（見た目を変えない）", async ({ page }) => {
    await open(page, FOCUS, true);
    await tabTo(page, "input");
    await expect(page.locator("#input")).toHaveCSS("outline-style", "none");
    await expect(page.locator("#input")).toHaveCSS("box-shadow", /0px 0px 0px 2px/);
  });
});

test.describe("文書のダークモードの CSS（実ブラウザ）", () => {
  type Mode = "light" | "dark";
  const { semantic, primary } = JSON.parse(readFileSync("design/contracts/tokens.json", "utf-8")).color;
  const { css, html } = darkModeSample();

  /** "#1b1c1d" を、ブラウザが返す "rgb(27, 28, 29)" の形にする */
  const rgb = (hex: string): string =>
    `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", ")})`;
  /** 見本の色。明るい画面と、暗い画面 */
  const expected = (mode: Mode) => ({
    surface: rgb(semantic[mode]["bg-surface"].value),
    border: rgb(semantic[mode]["border-default"].value),
    heading: rgb(semantic[mode]["text-heading"].value),
    body: rgb(semantic[mode]["text-default"].value),
    link: rgb(primary[mode === "light" ? "500" : "400"].value),
  });

  /** OS の設定と data-theme を決めて、ページを開く */
  const openAs = async (page: Page, os: Mode, fixed: Mode | null, body: string, source = css): Promise<void> => {
    await page.emulateMedia({ colorScheme: os });
    const compiler = await createTailwind4Compiler(`${theme}\n${source}`);
    const attribute = fixed ? ` data-theme="${fixed}"` : "";
    await page.setContent(`<!doctype html><html lang="ja"${attribute}><body>${body}</body></html>`);
    await page.addStyleTag({ content: compiler.build(classesIn(body)) });
  };
  /** 一部だけを変えた CSS。変わらなければ、対照は落ちる */
  const changed = (change: (root: Root) => void): string => {
    const root = postcss.parse(css);
    change(root);
    return root.toString();
  };
  /** 描かれた見本の色 */
  const colors = (page: Page) =>
    page.locator("section").evaluate((section) => {
      const styleOf = (selector: string) => getComputedStyle(section.querySelector(selector)!);
      return {
        surface: getComputedStyle(section).backgroundColor,
        border: getComputedStyle(section).borderTopColor,
        heading: styleOf("h2").color,
        body: styleOf(".text-body").color,
        link: styleOf("a").color,
      };
    });

  for (const [os, fixed, mode] of [
    ["light", null, "light"],
    ["dark", null, "dark"],
    ["light", "light", "light"],
    ["light", "dark", "dark"],
    ["dark", "light", "light"],
    ["dark", "dark", "dark"],
  ] as const) {
    test(`OS が ${os}、data-theme が ${fixed ?? "無い"}: 全部の色が ${mode} になる`, async ({ page }) => {
      await openAs(page, os, fixed, html);
      expect(await colors(page)).toEqual(expected(mode));
    });
  }

  test("対照: @custom-variant が無いと、固定しても dark: の class は OS の設定に従う", async ({ page }) => {
    const source = changed((root) => root.walkAtRules("custom-variant", (rule) => void rule.remove()));
    await openAs(page, "dark", "light", html, source);
    expect((await colors(page)).link).toBe(expected("dark").link);
  });

  test("対照: color-scheme で固定しないと、変数の色は OS の設定に従う", async ({ page }) => {
    const source = changed((root) =>
      root.walkDecls("color-scheme", (decl) => {
        if (/^(light|dark)$/i.test(decl.value.trim())) decl.remove();
      })
    );
    await openAs(page, "light", "dark", html, source);
    expect((await colors(page)).surface).toBe(expected("light").surface);
  });

  /** 明るい画面の中の、暗い領域に置いた Card の背景 */
  const cardInDarkArea = async (page: Page, source?: string): Promise<string> => {
    const card = contractSamples().find(({ name }) => name === "card.basic")!.html;
    await openAs(page, "light", null, `<div data-melta-card-theme style="color-scheme: dark">${card}</div>`, source);
    return page.locator("[data-melta-card-theme] > div").evaluate((el) => getComputedStyle(el).backgroundColor);
  };

  test("部分テーマの Card は、置いた領域の明暗に合う", async ({ page }) => {
    expect(await cardInDarkArea(page)).toBe(expected("dark").surface);
  });

  test("対照: 変数に明るい色だけを書くと、暗い領域の Card が白くなる", async ({ page }) => {
    const source = changed((root) =>
      root.walkDecls("--bg-surface", (decl) => {
        decl.value = semantic.light["bg-surface"].value;
      })
    );
    expect(await cardInDarkArea(page, source)).toBe(expected("light").surface);
  });
});
