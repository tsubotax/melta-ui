/**
 * サイドバーの見本（components/sidebar.md §6-3・§6-4）と、そのデモ（examples/sidebar-demo.html）を
 * 実ブラウザで確かめる。
 *
 * sidebar-drawer.spec.ts は、見本の HTML と JavaScript の配線を文字列で見る。ここでは、
 * 見本に書かれたままの HTML と JavaScript をブラウザで動かし、キーボードとマウスで操作する。
 * 見本の CSS は Tailwind CSS 4 + web/theme.css でビルドする。
 *
 * 見ていること:
 * - 閉じた Drawer は画面に見えず、Tab も入らない
 * - ボタンで開き、フォーカスが最初のナビ項目に移る。Tab は Drawer の中を回る
 * - 開いている間は、背面にフォーカスを移せない
 * - Escape・オーバーレイ・閉じるボタンで閉じ、フォーカスがボタンに戻る
 * - 開いたまま画面が広がったら、開いた状態を片づける
 * - ナビの形が違う画面（ボタンだけ、無効なリンクが末尾、先頭が非表示、操作できる項目なし）でも同じように動く
 * - デモは、枠の中で開閉し、項目を選んでもページの先頭へ飛ばない
 *
 * 「対照」と付いた検査は、守りを 1 つ外すと不具合が実際に起きることを確かめる。
 */
import { expect, test, type Page } from "@playwright/test";
import { buildTailwind4Theme } from "../scripts/design/export-tailwind4-theme.js";
import {
  editDrawer,
  readSidebarSample,
  removeDrawerAttribute,
  sidebarPageHtml,
} from "./support/sidebar-sample.js";
import { classesIn, createTailwind4Compiler } from "./support/tailwind4-compile.js";

const theme = buildTailwind4Theme();
const sample = readSidebarSample();

const MOBILE = { width: 390, height: 700 };
const TABLET = { width: 820, height: 700 };
const DESKTOP = { width: 1280, height: 700 };

/** 開いた Drawer の中を Tab で 1 周したときの並び（最初のナビ項目から始めて、そこへ戻る） */
const DRAWER_CYCLE = [
  "Drawer: プロジェクト",
  "Drawer: 通知3",
  "Drawer: 設定",
  "Drawer: メニューを閉じる",
  "Drawer: ダッシュボード",
];

/** リンクの開始タグ（属性の並びに頼らない）。$1 が属性の並び */
const LINK_TAG = /<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const isDisabledLink = (attributes: string): boolean => /\saria-disabled="true"/.test(attributes);
const withoutHref = (attributes: string): string => attributes.replace(/\shref="[^"]*"/, "");

interface OpenOptions {
  body?: string;
  script?: string;
  /** false にすると、スライドのアニメーションを止めない */
  reducedMotion?: boolean;
}

/** 見本をページとして開く */
async function open(
  page: Page,
  viewport: { width: number; height: number },
  options: OpenOptions = {}
): Promise<void> {
  const body = options.body ?? sample.body;
  await page.setViewportSize(viewport);
  // スライドの途中を見ないように、既定では動きを止める（見本の motion-reduce:transition-none が効く）
  await page.emulateMedia({ reducedMotion: options.reducedMotion === false ? "no-preference" : "reduce" });
  const compiler = await createTailwind4Compiler(theme);
  await page.setContent(sidebarPageHtml(body, options.script ?? sample.script));
  // shadow-xl は JavaScript が付け外しするので、HTML の class 属性からは拾えない
  await page.addStyleTag({ content: compiler.build([...classesIn(body), "shadow-xl"]) });
}

/** いまフォーカスがある要素を「場所: 名前」で返す */
async function focused(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "(なし)";
    const name = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ");
    const place = el.closest("#sidebar-drawer")
      ? "Drawer"
      : el.closest("#sidebar-background")
        ? "背面"
        : el.closest("aside")
          ? "固定サイドバー"
          : "ほか";
    return `${place}: ${name}`;
  });
}

/** キーを times 回押し、そのたびにフォーカスが移った先を並べる */
async function press(page: Page, key: string, times: number): Promise<string[]> {
  const stops: string[] = [];
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    stops.push(await focused(page));
  }
  return stops;
}

/** Drawer の左右の端（画面の左端からの px）。display: none のときは 0 / 0 */
async function drawerEdges(page: Page): Promise<{ left: number; right: number }> {
  return page.locator("#sidebar-drawer").evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { left: Math.round(rect.left), right: Math.round(rect.right) };
  });
}

async function expectOpen(page: Page): Promise<void> {
  await expect(page.locator("#sidebar-trigger")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#sidebar-drawer")).toHaveJSProperty("inert", false);
  await expect(page.locator("#sidebar-background")).toHaveJSProperty("inert", true);
  await expect(page.locator("#sidebar-overlay")).toBeVisible();
  await expect.poll(() => drawerEdges(page)).toEqual({ left: 0, right: 256 });
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
}

async function expectClosed(page: Page): Promise<void> {
  await expect(page.locator("#sidebar-trigger")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#sidebar-drawer")).toHaveJSProperty("inert", true);
  await expect(page.locator("#sidebar-background")).toHaveJSProperty("inert", false);
  await expect(page.locator("#sidebar-overlay")).toBeHidden();
  // 画面の左の外にある（影も漏れない）
  await expect.poll(async () => (await drawerEdges(page)).right).toBeLessThanOrEqual(0);
  await expect(page.locator("#sidebar-drawer")).toHaveCSS("box-shadow", "none");
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
}

test.describe("サイドバーの見本（実ブラウザ）: lg 未満は Drawer", () => {
  test("閉じた Drawer は画面に見えず、Tab も入らない", async ({ page }) => {
    await open(page, MOBILE);
    await expectClosed(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const stops = await press(page, "Tab", 8);
    expect(stops.slice(0, 3)).toEqual(["背面: メニューを開く", "背面: メインのリンク", "背面: メインのボタン"]);
    expect(stops.filter((stop) => stop.startsWith("Drawer"))).toEqual([]);
  });

  test("対照: Drawer から inert を外すと、閉じた Drawer に Tab が入る", async ({ page }) => {
    await open(page, MOBILE, { body: removeDrawerAttribute(sample.body, "inert") });

    const stops = await press(page, "Tab", 8);
    expect(stops.filter((stop) => stop.startsWith("Drawer")).length).toBeGreaterThan(0);
  });

  test("ボタンで開く: フォーカスが最初のナビ項目に移り、Tab は Drawer の中を回る", async ({ page }) => {
    await open(page, MOBILE);
    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);
    await expect.poll(() => focused(page)).toBe("Drawer: ダッシュボード");
    // 影は開いている間だけ付く
    await expect(page.locator("#sidebar-drawer")).toHaveCSS(
      "box-shadow",
      /rgba\(0, 0, 0, 0\.1\) 0px 20px 25px -5px, rgba\(0, 0, 0, 0\.1\) 0px 8px 10px -6px$/
    );

    expect(await press(page, "Tab", 5)).toEqual(DRAWER_CYCLE);
    expect(await press(page, "Shift+Tab", 2)).toEqual(["Drawer: メニューを閉じる", "Drawer: 設定"]);
  });

  test("開いている間は、背面にフォーカスを移せない", async ({ page }) => {
    await open(page, MOBILE);
    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);

    await page.evaluate(() => document.getElementById("main-link")?.focus());
    expect(await focused(page)).toBe("Drawer: ダッシュボード");
  });

  test("対照: 背面を inert にしないと、開いている間に背面へフォーカスが移る", async ({ page }) => {
    const script = sample.script.replace("background.inert = true;", "");
    expect(script).not.toBe(sample.script);
    await open(page, MOBILE, { script });
    await page.locator("#sidebar-trigger").click();
    await expect(page.locator("#sidebar-trigger")).toHaveAttribute("aria-expanded", "true");

    await page.evaluate(() => document.getElementById("main-link")?.focus());
    expect(await focused(page)).toBe("背面: メインのリンク");
  });

  const closings: Array<[string, (page: Page) => Promise<void>]> = [
    ["Escape", (page) => page.keyboard.press("Escape")],
    // 幅 390px の画面で、Drawer（左の 256px）の右に見えているオーバーレイを押す
    ["オーバーレイ", (page) => page.locator("#sidebar-overlay").click({ position: { x: 330, y: 400 } })],
    ["閉じるボタン", (page) => page.locator('#sidebar-drawer button[aria-label="メニューを閉じる"]').click()],
  ];
  for (const [name, close] of closings) {
    test(`${name}で閉じる: フォーカスがメニューを開くボタンに戻り、もう一度開ける`, async ({ page }) => {
      await open(page, MOBILE);
      await page.locator("#sidebar-trigger").click();
      await expectOpen(page);

      await close(page);
      await expectClosed(page);
      await expect(page.locator("#sidebar-trigger")).toBeFocused();
      // 閉じたあとは、背面を Tab で進める
      expect(await press(page, "Tab", 2)).toEqual(["背面: メインのリンク", "背面: メインのボタン"]);

      await page.locator("#sidebar-trigger").click();
      await expectOpen(page);
      await expect.poll(() => focused(page)).toBe("Drawer: ダッシュボード");
    });
  }

  test("ナビがボタンだけの画面でも、最初のナビ項目にフォーカスが移る", async ({ page }) => {
    const body = editDrawer(sample.body, (drawer) =>
      drawer
        .replace(
          LINK_TAG,
          (_, attributes: string) =>
            `<button type="button"${isDisabledLink(attributes) ? " disabled" : ""}${withoutHref(attributes)}>`
        )
        .replace(/<\/a>/g, "</button>")
    );
    await open(page, MOBILE, { body });
    await expect(page.locator("#sidebar-drawer nav a")).toHaveCount(0);
    await expect(page.locator("#sidebar-drawer nav button")).toHaveCount(5);

    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);
    await expect.poll(() => focused(page)).toBe("Drawer: ダッシュボード");
    expect(await press(page, "Tab", 5)).toEqual(DRAWER_CYCLE);
  });

  test("無効なリンクが href を持って末尾にあっても、Tab は Drawer の中を回る", async ({ page }) => {
    const body = editDrawer(sample.body, (drawer) =>
      drawer.replace(LINK_TAG, (tag, attributes: string) =>
        isDisabledLink(attributes) ? `<a href="#admin"${attributes}>` : tag
      )
    );
    await open(page, MOBILE, { body });
    await expect(page.locator('#sidebar-drawer nav a[href="#admin"][tabindex="-1"]')).toHaveCount(1);

    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);
    await expect.poll(() => focused(page)).toBe("Drawer: ダッシュボード");
    expect(await press(page, "Tab", 5)).toEqual(DRAWER_CYCLE);
  });

  /** Drawer の最初のナビ項目を、場所を残したまま見えなくする（visibility: hidden） */
  const hideFirstNavItem = (body: string): string =>
    editDrawer(body, (drawer) => drawer.replace(/<a\b/, '<a style="visibility: hidden"'));

  test("先頭のナビ項目が見えない画面では、次の項目にフォーカスが移る", async ({ page }) => {
    await open(page, MOBILE, { body: hideFirstNavItem(sample.body) });
    await expect(page.locator("#sidebar-drawer nav a").first()).toHaveCSS("visibility", "hidden");

    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);
    await expect.poll(() => focused(page)).toBe("Drawer: プロジェクト");
    expect(await press(page, "Tab", 4)).toEqual([
      "Drawer: 通知3",
      "Drawer: 設定",
      "Drawer: メニューを閉じる",
      "Drawer: プロジェクト",
    ]);
  });

  test("対照: 見えない項目を除かないと、開いてもフォーカスが Drawer に入らない", async ({ page }) => {
    const script = sample.script.replace(" && getComputedStyle(el).visibility === 'visible'", "");
    expect(script).not.toBe(sample.script);
    await open(page, MOBILE, { body: hideFirstNavItem(sample.body), script });

    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);
    expect(await focused(page)).not.toMatch(/^Drawer:/);
  });

  test("操作できるナビ項目が無い画面では、閉じるボタンにフォーカスが移る", async ({ page }) => {
    const body = editDrawer(sample.body, (drawer) =>
      drawer.replace(LINK_TAG, (tag, attributes: string) =>
        isDisabledLink(attributes) ? tag : `<a aria-disabled="true" tabindex="-1"${withoutHref(attributes)}>`
      )
    );
    await open(page, MOBILE, { body });
    await expect(page.locator("#sidebar-drawer nav a[href]")).toHaveCount(0);

    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);
    await expect.poll(() => focused(page)).toBe("Drawer: メニューを閉じる");
    // 止まれる要素が 1 つだけでも、Tab は Drawer の外へ出ない
    expect(await press(page, "Tab", 2)).toEqual(["Drawer: メニューを閉じる", "Drawer: メニューを閉じる"]);
    expect(await press(page, "Shift+Tab", 1)).toEqual(["Drawer: メニューを閉じる"]);
  });

  test("開いたまま画面が lg 以上に広がると、開いた状態を片づける", async ({ page }) => {
    await open(page, TABLET);
    await page.locator("#sidebar-trigger").click();
    await expectOpen(page);

    await page.setViewportSize(DESKTOP);
    await expect(page.locator("#sidebar-trigger")).toBeHidden();
    await expect(page.locator("#sidebar-drawer")).toBeHidden();
    await expectClosed(page);

    // 幅を戻すと、閉じた状態で出る
    await page.setViewportSize(TABLET);
    await expect(page.locator("#sidebar-trigger")).toBeVisible();
    await expectClosed(page);
  });

  test("対照: 幅が変わったときの片づけが無いと、広げたあとも背面を操作できない", async ({ page }) => {
    const script = sample.script.replace(/window\.addEventListener\('resize'[\s\S]*?\n\}\);\n/, "");
    expect(script).not.toBe(sample.script);
    await open(page, TABLET, { script });
    await page.locator("#sidebar-trigger").click();
    await expect(page.locator("#sidebar-trigger")).toHaveAttribute("aria-expanded", "true");

    await page.setViewportSize(DESKTOP);
    await expect(page.locator("#sidebar-trigger")).toBeHidden();
    await expect(page.locator("#sidebar-background")).toHaveJSProperty("inert", true);
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  });

  test("動きを減らす設定では Drawer のスライドを止め、そうでなければ 300ms で動かす", async ({ page }) => {
    await open(page, MOBILE);
    await expect(page.locator("#sidebar-drawer")).toHaveCSS("transition-property", "none");

    await open(page, MOBILE, { reducedMotion: false });
    await expect(page.locator("#sidebar-drawer")).not.toHaveCSS("transition-property", "none");
    await expect(page.locator("#sidebar-drawer")).toHaveCSS("transition-duration", "0.3s");
  });
});

test.describe("サイドバーの見本（実ブラウザ）: lg 以上は固定表示", () => {
  test("固定サイドバーだけが出て、Tab は Drawer に入らない", async ({ page }) => {
    await open(page, DESKTOP);
    await expect(page.locator("#sidebar-trigger")).toBeHidden();
    await expect(page.locator("#sidebar-drawer")).toBeHidden();
    await expect(page.locator("aside:not(#sidebar-drawer)")).toBeVisible();

    const stops = await press(page, "Tab", 8);
    expect(stops.slice(0, 6)).toEqual([
      "固定サイドバー: ダッシュボード",
      "固定サイドバー: プロジェクト",
      "固定サイドバー: 通知3",
      "固定サイドバー: 設定",
      "背面: メインのリンク",
      "背面: メインのボタン",
    ]);
    expect(stops.filter((stop) => stop.startsWith("Drawer"))).toEqual([]);
  });
});

test.describe("サイドバーのデモ（examples/sidebar-demo.html）", () => {
  interface Demo {
    name: string;
    trigger: string;
    drawer: string;
    overlay: string;
    /** 開いている間 inert にする背面 */
    background: string;
    /** 背面の要素の数（Demo 4 はヘッダーとメインの 2 つ） */
    backgrounds: number;
    viewport?: { width: number; height: number };
  }
  const DEMO4: Demo = {
    name: "Demo 4",
    trigger: "#drawer-trigger",
    drawer: "#sidebar-drawer",
    overlay: "#sidebar-overlay",
    background: '[data-drawer-background="demo4"]',
    backgrounds: 2,
  };
  const DEMO6: Demo = {
    name: "Demo 6",
    trigger: "#responsive-drawer-trigger",
    drawer: "#responsive-drawer",
    overlay: "#responsive-overlay",
    background: '[data-drawer-background="demo6"]',
    backgrounds: 1,
    viewport: { width: 820, height: 800 },
  };

  async function openDemo(page: Page, demo: Demo): Promise<void> {
    if (demo.viewport) await page.setViewportSize(demo.viewport);
    await page.goto("/examples/sidebar-demo.html");
    await page.waitForLoadState("networkidle");
    // デモは Tailwind の CDN を読む。読めていないと以降の検査が別の理由で落ちるので、先に切り分ける
    await expect(page.locator(demo.drawer), "Tailwind の CDN の CSS が効いていません").toHaveCSS(
      "position",
      "absolute"
    );
    await expect(page.locator(demo.background)).toHaveCount(demo.backgrounds);
  }

  /** 背面の要素それぞれの inert */
  const backgroundInert = (page: Page, demo: Demo): Promise<boolean[]> =>
    page.locator(demo.background).evaluateAll((els) => els.map((el) => (el as HTMLElement).inert));

  /** Drawer とオーバーレイが、デモの枠（Drawer の親）に重なっているか */
  const overlapsFrame = (page: Page, demo: Demo): Promise<{ drawer: boolean; overlay: boolean }> =>
    page.locator(demo.drawer).evaluate((el, overlaySelector) => {
      const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1;
      const frame = el.parentElement!.getBoundingClientRect();
      const panel = el.getBoundingClientRect();
      const overlay = document.querySelector(overlaySelector)!.getBoundingClientRect();
      return {
        drawer: near(panel.left, frame.left) && near(panel.top, frame.top) && near(panel.bottom, frame.bottom),
        overlay:
          near(overlay.left, frame.left) &&
          near(overlay.right, frame.right) &&
          near(overlay.top, frame.top) &&
          near(overlay.bottom, frame.bottom),
      };
    }, demo.overlay);

  /** デモの枠（Drawer の親）の外にあって、まだ操作できる要素の数 */
  const reachableOutsideFrame = (page: Page, demo: Demo): Promise<number> =>
    page.locator(demo.drawer).evaluate((el) => {
      const frame = el.parentElement!;
      return Array.from(document.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")).filter(
        (candidate) => !frame.contains(candidate) && !candidate.closest("[inert]")
      ).length;
    });

  /** inert が付いている要素（id で表す） */
  const inertElements = (page: Page): Promise<string[]> =>
    page.locator("[inert]").evaluateAll((els) => els.map((el) => el.id || el.tagName.toLowerCase()).sort());

  /** フォーカスが Drawer の中にあるか */
  const focusInDrawer = (page: Page, demo: Demo): Promise<boolean> =>
    page.evaluate((selector) => !!document.activeElement?.closest(selector), demo.drawer);

  async function expectDemoOpen(page: Page, demo: Demo): Promise<void> {
    await expect(page.locator(demo.trigger)).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(demo.drawer)).toHaveJSProperty("inert", false);
    await expect.poll(() => backgroundInert(page, demo)).toEqual(Array(demo.backgrounds).fill(true));
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
    // 開いた Drawer とオーバーレイは、デモの枠に重なる（枠の relative が無いと、ページの左上を基準に置かれる）
    await expect.poll(() => overlapsFrame(page, demo)).toEqual({ drawer: true, overlay: true });
    // オーバーレイは見えていて、押せる
    await expect(page.locator(demo.overlay)).toHaveCSS("opacity", "1");
    await expect(page.locator(demo.overlay)).toHaveCSS("pointer-events", "auto");
    // デモの枠の外（ほかのデモ）も操作できない。枠の外のリンクでページが動くと、Drawer を閉じる手段が画面から消える
    await expect.poll(() => reachableOutsideFrame(page, demo)).toBe(0);
  }

  async function expectDemoClosed(page: Page, demo: Demo): Promise<void> {
    await expect(page.locator(demo.trigger)).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(demo.drawer)).toHaveJSProperty("inert", true);
    await expect.poll(() => backgroundInert(page, demo)).toEqual(Array(demo.backgrounds).fill(false));
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    await expect(page.locator(demo.overlay)).toHaveCSS("pointer-events", "none");
    // inert が残るのは、閉じている 2 つの Drawer だけ（枠の外とほかのデモは、操作できる状態へ戻る）
    await expect.poll(() => inertElements(page)).toEqual(["responsive-drawer", "sidebar-drawer"]);
  }

  test("Demo 4: 閉じた Drawer に Tab が入らず、開閉でフォーカスが行き来する", async ({ page }) => {
    await openDemo(page, DEMO4);
    const trigger = page.locator(DEMO4.trigger);
    await expectDemoClosed(page, DEMO4);

    await trigger.focus();
    await page.keyboard.press("Tab");
    expect(await focusInDrawer(page, DEMO4)).toBe(false);

    await trigger.click();
    await expectDemoOpen(page, DEMO4);
    await expect.poll(() => focusInDrawer(page, DEMO4)).toBe(true);
    // Drawer の中の操作できる要素は 6 つ。何回 Tab を押しても外へ出ない
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInDrawer(page, DEMO4)).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expectDemoClosed(page, DEMO4);
    await expect(trigger).toBeFocused();
  });

  for (const demo of [DEMO4, DEMO6]) {
    test(`${demo.name}: Drawer の中の項目を選ぶと閉じて、ページの先頭へ飛ばない`, async ({ page }) => {
      await openDemo(page, demo);
      const trigger = page.locator(demo.trigger);
      await trigger.click();
      await expectDemoOpen(page, demo);

      // デモはページの途中にある。項目は行き先を持たない（href="#"）ので、そのまま移動すると、
      // スクロールを止めたままページの先頭へ飛び、Drawer を閉じる手段が画面から消える
      const item = page.locator(`${demo.drawer} nav a`, { hasText: "プロジェクト" });
      await item.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await item.click();

      await expectDemoClosed(page, demo);
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await expect(trigger).toBeInViewport();
      await expect(trigger).toBeFocused();
    });
  }

  test("Demo 6: 開いている間は、隣のデモのリンクを押してもページが動かない", async ({ page }) => {
    await openDemo(page, DEMO6);
    const trigger = page.locator(DEMO6.trigger);

    // Demo 5 の最後の項目（行き先を持たない href="#"）と、Demo 6 のメニューを開くボタンを同じ画面に入れる
    const neighbour = page.locator('nav[aria-label="状態デモ"] a[href="#"]').last();
    await neighbour.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 40));
    await expect(neighbour).toBeInViewport({ ratio: 1 });
    await expect(trigger).toBeInViewport({ ratio: 1 });

    await trigger.click();
    await expectDemoOpen(page, DEMO6);

    // inert の中の要素は locator.click() では押せないので、座標でポインターを送る
    await expect(neighbour).toBeInViewport({ ratio: 1 });
    const box = (await neighbour.boundingBox())!;
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(0);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    // ページは先頭へ飛ばず、Drawer は開いたまま画面に残る
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expectDemoOpen(page, DEMO6);

    // そのあと、オーバーレイを押して閉じられる
    await page.locator(DEMO6.overlay).click();
    await expectDemoClosed(page, DEMO6);
    await expect(trigger).toBeFocused();
  });

  test("Demo 6: 開いたままブラウザで戻っても、ページを操作できる", async ({ page }) => {
    await openDemo(page, DEMO6);
    // 行き先のないリンク（href="#"）を押すと、履歴が 1 つ増える
    await page.locator('nav[aria-label="状態デモ"] a[href="#"]').first().click();
    await expect(page).toHaveURL(/#$/);

    await page.locator(DEMO6.trigger).click();
    await expectDemoOpen(page, DEMO6);

    // 戻ると、履歴に残っていた位置へページが動く。開いたままだと、スクロールを止めた状態で Drawer が画面の外へ出る
    await page.goBack();
    await expect(page).not.toHaveURL(/#$/);
    await expectDemoClosed(page, DEMO6);
  });

  test("Demo 6: 開いたまま画面が広がっても、ページを操作できる", async ({ page }) => {
    await openDemo(page, DEMO6);
    const trigger = page.locator(DEMO6.trigger);

    // メニューを開くボタンは、デモの枠の中にある
    await expect(trigger).toBeVisible();
    const insideFrame = await trigger.evaluate((el) => {
      const frame = document.getElementById("responsive-drawer")?.parentElement;
      if (!frame) return false;
      const button = el.getBoundingClientRect();
      const box = frame.getBoundingClientRect();
      return button.top >= box.top && button.bottom <= box.bottom && button.left >= box.left && button.right <= box.right;
    });
    expect(insideFrame).toBe(true);

    await trigger.click();
    await expectDemoOpen(page, DEMO6);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(trigger).toBeHidden();
    await expectDemoClosed(page, DEMO6);

    // 幅を戻すと、閉じた状態で出る
    await page.setViewportSize({ width: 820, height: 800 });
    await expect(trigger).toBeVisible();
    await expectDemoClosed(page, DEMO6);
  });
});
