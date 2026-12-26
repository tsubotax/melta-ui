/**
 * 文書の見本（components/*.md の HTML・CSS・JavaScript）を、実ブラウザで読み込んで操作する検査。
 *
 * sample-handlers.spec.ts は、ボタンが呼ぶ関数の定義を、ブラウザを使わずに確かめる。
 * ここでは、見本に書かれたままの HTML・CSS・JavaScript を 1 枚のページにして開き、
 * マウスとキーボードで操作する。CSS は Tailwind CSS 4 + web/theme.css でビルドする。
 *
 * 見ていること:
 * - ボタンから関数を呼ぶ見本は、どの文書もエラーなく読み込め、呼ぶ関数がページにある
 * - Accordion: 開閉、単一展開と複数展開、閉じた Panel に Tab が入らない、開いたあと幅が変わっても切れない
 * - Alert: 閉じるボタンでフェードして消える。閉じるボタンのアイコンが、メッセージの 1 行目の中央にある
 * - Copy Button: クリップボードに入り、成功したときだけ完了の表示になり、2 秒後に戻る
 * - Dropdown: 開閉しても、ページにあるほかの部品（aria-expanded を持つ部品、別の実装のメニュー）に触らない
 *
 * 「対照」と付いた検査は、守りを 1 つ外すと不具合が実際に起きることを確かめる。
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { buildTailwind4Theme } from "../scripts/design/export-tailwind4-theme.js";
import {
  docPaths,
  missingFunctions,
  parseDocSample,
  readDocSample,
  replaceOnce,
  samplePageHtml,
  type DocSample,
} from "./support/doc-samples.js";
import { classesIn, createTailwind4Compiler } from "./support/tailwind4-compile.js";

const theme = buildTailwind4Theme();

// クリップボードは安全なオリジンでしか使えないので、見本のページは localhost の URL で返す
const ORIGIN = "http://localhost:3333";
const SAMPLE_URL = `${ORIGIN}/__doc-sample__/index.html`;

type SampleParts = Pick<DocSample, "html" | "blockScripts" | "css">;

interface OpenOptions {
  /** 見本の HTML の差し替え（1 つのコードブロックが 1 要素） */
  html?: string[];
  /** 見本の JavaScript の差し替え */
  scripts?: string[];
  /** 見本の前に足す HTML */
  before?: string;
  /** JavaScript が付け外しする class（HTML の class 属性からは拾えないもの） */
  classes?: string[];
  /** テストの都合で足す CSS */
  css?: string;
  /** false にすると、動きを減らす設定を使わない */
  reducedMotion?: boolean;
  viewport?: { width: number; height: number };
}

/** 見本を 1 枚のページにして開く。返り値は、ページで起きたエラーの一覧（あとから増える） */
async function openSample(page: Page, sample: SampleParts, options: OpenOptions = {}): Promise<string[]> {
  const html = options.html ?? sample.html.map((block) => block.code);
  const scripts = options.scripts ?? sample.blockScripts;
  const compiler = await createTailwind4Compiler(theme);
  const css = [
    compiler.build([...classesIn(html.join("\n") + (options.before ?? "")), ...(options.classes ?? [])]),
    ...sample.css,
    options.css ?? "",
  ].join("\n");
  const pageHtml = samplePageHtml({ html, scripts, css, before: options.before });

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize(options.viewport ?? { width: 1000, height: 700 });
  // 動きの途中を見ないように、既定では動きを減らす設定にする
  await page.emulateMedia({ reducedMotion: options.reducedMotion === false ? "no-preference" : "reduce" });
  // 見本のページだけを返す。外への通信はさせない
  await page.route("**/*", (route) =>
    route.request().url() === SAMPLE_URL
      ? route.fulfill({ contentType: "text/html; charset=utf-8", body: pageHtml })
      : route.abort()
  );
  await page.goto(SAMPLE_URL);
  return errors;
}

/** 文書に 1 つだけ載っている JavaScript のコードブロック */
function onlyScript(sample: DocSample): string {
  if (sample.blockScripts.length !== 1) {
    throw new Error(`${sample.path} の JavaScript のコードブロックが ${sample.blockScripts.length} 個あります（1 個のはず）`);
  }
  return sample.blockScripts[0];
}

/**
 * calls（"f" や "window.f"）を、書かれた形のままページのグローバルで評価したときの種類（typeof の結果）。
 * トップレベルの const で定義した関数は、"f" なら "function"、"window.f" なら "undefined" になる。
 */
async function kindsInPage(page: Page, calls: string[]): Promise<Record<string, string>> {
  return page.evaluate(
    (list) => Object.fromEntries(list.map((call) => [call, (0, eval)(`typeof ${call}`) as string])),
    calls
  );
}

/** el で始まった transition の対象プロパティを、window.__transitions に記録する */
async function recordTransitions(target: Locator): Promise<void> {
  await target.evaluate((el) => {
    const runs: string[] = [];
    (window as unknown as { __transitions: string[] }).__transitions = runs;
    el.addEventListener("transitionrun", (event) => {
      if (event.target === el) runs.push((event as TransitionEvent).propertyName);
    });
  });
}

function transitions(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __transitions: string[] }).__transitions);
}

/** いまフォーカスがある要素の id（無ければ aria-controls の値） */
function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "(なし)";
    return el.id || el.getAttribute("aria-controls") || el.tagName;
  });
}

const samples = docPaths().map(readDocSample);
const withHandlers = samples.filter((s) => s.handlers.some((h) => h.calls.length > 0));

const accordion = readDocSample("components/accordion.md");
const alertDoc = readDocSample("components/alert.md");
const copyButton = readDocSample("components/copy-button.md");
const dropdown = readDocSample("components/dropdown.md");

/** 動きを減らす設定のときに待たない、という守り（Accordion と Alert の JavaScript に同じ行がある） */
const WAIT_LINE = "var wait = style.transitionProperty === 'none' ? 0 : parseFloat(style.transitionDuration) * 1000;";
const WAIT_ALWAYS = "var wait = parseFloat(style.transitionDuration) * 1000;";

test.describe("文書の見本: 実ブラウザで読み込む", () => {
  test("検査の対象になる文書がある", () => {
    expect(withHandlers.map((s) => s.path)).toEqual(
      expect.arrayContaining([
        "components/accordion.md",
        "components/alert.md",
        "components/copy-button.md",
        "components/datepicker.md",
        "components/dropdown.md",
        "components/sidebar.md",
      ])
    );
  });

  for (const sample of withHandlers) {
    test(`${sample.path}: エラーなく読み込め、ボタンが呼ぶ関数がページにある`, async ({ page }) => {
      const errors = await openSample(page, sample);
      const calls = [...new Set(sample.handlers.flatMap((h) => h.calls))];

      expect(await kindsInPage(page, calls)).toEqual(Object.fromEntries(calls.map((call) => [call, "function"])));
      expect(errors, "読み込みの途中でエラーが出ています").toEqual([]);
    });
  }

  test("呼び方と定義の書き方の組み合わせを、押したときの動きどおりに見分ける", async ({ page }) => {
    // [呼び方, 押すと動くか]
    const cases: Array<[string, boolean]> = [
      ["byDeclaration", true],
      ["byWindow", true],
      ["byConst", true],
      ["hiddenInside", false],
      ["window.byDeclaration", true],
      ["window.byWindow", true],
      // トップレベルの const は window のプロパティにならないので、window. を付けると呼べない
      ["window.byConst", false],
    ];
    const calls = cases.map(([call]) => call);
    const html = [
      // id を関数と同じ名前にしない。id が付いた要素は、その名前でグローバルから見えてしまう
      ...calls.map((call, index) => `<button type="button" id="call-${index}" onclick="${call}(this)">${call}</button>`),
      // HTML は属性名の大文字と小文字を区別しない。onClick と書いても動く
      '<button type="button" id="call-capital" onClick="byDeclaration(this)">onClick</button>',
    ].join("\n");
    const script = [
      "function byDeclaration(button) { button.dataset.done = 'yes'; }",
      "(function() { window.byWindow = function(button) { button.dataset.done = 'yes'; }; })();",
      "const byConst = (button) => { button.dataset.done = 'yes'; };",
      "(function() { function hiddenInside(button) { button.dataset.done = 'yes'; } })();",
    ].join("\n");
    const errors = await openSample(page, { html: [], blockScripts: [], css: [] }, { html: [html], scripts: [script] });

    expect(await kindsInPage(page, calls)).toEqual(
      Object.fromEntries(cases.map(([call, works]) => [call, works ? "function" : "undefined"]))
    );

    // 実際に押す。呼べるものは動き、呼べないものはエラーになる
    for (const index of calls.keys()) await page.locator(`#call-${index}`).click();
    await page.locator("#call-capital").click();
    await expect(page.locator('[data-done="yes"]')).toHaveCount(6);
    await expect.poll(() => errors.length).toBe(2);
    expect(errors[0]).toContain("hiddenInside is not defined");
    expect(errors[1]).toContain("window.byConst is not a function");

    // ブラウザを使わない検査（sample-handlers.spec.ts）も、同じ判定になる
    const markdown = ["```html", html, "```", "```javascript", script, "```"].join("\n");
    const sample = parseDocSample(markdown);
    expect(sample.handlers).toHaveLength(calls.length + 1);
    expect(missingFunctions(sample).map((m) => m.name)).toEqual(["hiddenInside", "window.byConst"]);
  });
});

test.describe("Accordion の見本（components/accordion.md）", () => {
  const trigger = (page: Page, panelId: string): Locator => page.locator(`button[aria-controls="${panelId}"]`);
  const panel = (page: Page, panelId: string): Locator => page.locator(`#${panelId}`);
  const ROTATED = /(^|\s)rotate-180(\s|$)/;

  /** Panel の見えている高さ（px） */
  const panelHeight = (page: Page, panelId: string): Promise<number> =>
    panel(page, panelId).evaluate((el) => Math.round(el.getBoundingClientRect().height));
  /** Panel の中身が、下で切れているか */
  const panelClipped = (page: Page, panelId: string): Promise<boolean> =>
    panel(page, panelId).evaluate((el) => el.scrollHeight > el.clientHeight);
  /** Panel の style 属性に残っている高さの上限 */
  const inlineMaxHeight = (page: Page, panelId: string): Promise<string> =>
    panel(page, panelId).evaluate((el) => (el as HTMLElement).style.maxHeight);

  async function expectOpen(page: Page, panelId: string): Promise<void> {
    await expect(trigger(page, panelId)).toHaveAttribute("aria-expanded", "true");
    await expect(trigger(page, panelId).locator("svg")).toHaveAttribute("class", ROTATED);
    await expect(panel(page, panelId)).toHaveJSProperty("inert", false);
    await expect.poll(() => panelHeight(page, panelId)).toBeGreaterThan(0);
    // 中身がすべて見えている
    await expect.poll(() => panelClipped(page, panelId)).toBe(false);
  }

  async function expectClosed(page: Page, panelId: string): Promise<void> {
    await expect(trigger(page, panelId)).toHaveAttribute("aria-expanded", "false");
    await expect(trigger(page, panelId).locator("svg")).not.toHaveAttribute("class", ROTATED);
    await expect(panel(page, panelId)).toHaveJSProperty("inert", true);
    await expect.poll(() => panelHeight(page, panelId)).toBe(0);
  }

  /** それぞれの Panel の中に、フォーカスできるリンクを 1 つ足す（見本の Panel は文章だけなので） */
  async function addLinks(page: Page): Promise<void> {
    await page.evaluate(() => {
      for (const button of document.querySelectorAll("button[aria-controls]")) {
        const target = document.getElementById(button.getAttribute("aria-controls") ?? "");
        if (!target || !target.firstElementChild) throw new Error("Panel が見つかりません");
        const link = document.createElement("a");
        link.href = "#";
        link.id = `link-in-${target.id}`;
        link.textContent = "リンク";
        target.firstElementChild.append(link);
      }
    });
  }

  /** 押した直後（タイマーを 1 回まわしたあと）に、Panel に残っている高さの上限 */
  const maxHeightRightAfterClick = (page: Page, panelId: string): Promise<string> =>
    trigger(page, panelId).evaluate(async (button) => {
      (button as HTMLElement).click();
      await new Promise((done) => setTimeout(done, 0));
      const target = document.getElementById(button.getAttribute("aria-controls") ?? "");
      return target ? target.style.maxHeight : "(Panel なし)";
    });

  test("最初は、デフォルト展開の項目だけが開いている", async ({ page }) => {
    const errors = await openSample(page, accordion);

    await expectOpen(page, "default-panel-1");
    for (const id of [
      "panel-1",
      "panel-2",
      "panel-3",
      "multi-panel-1",
      "multi-panel-2",
      "noborder-panel-1",
      "noborder-panel-2",
      "default-panel-2",
    ]) {
      await expectClosed(page, id);
    }
    expect(errors).toEqual([]);
  });

  test("クリックで開き、もう一度クリックで閉じる", async ({ page }) => {
    const errors = await openSample(page, accordion);

    await trigger(page, "panel-1").click();
    await expectOpen(page, "panel-1");
    await trigger(page, "panel-1").click();
    await expectClosed(page, "panel-1");
    expect(errors).toEqual([]);
  });

  test("単一展開: 別の項目を開くと、開いていた項目が閉じる", async ({ page }) => {
    await openSample(page, accordion);

    await trigger(page, "panel-1").click();
    await expectOpen(page, "panel-1");
    await trigger(page, "panel-2").click();
    await expectOpen(page, "panel-2");
    await expectClosed(page, "panel-1");
    await expectClosed(page, "panel-3");
  });

  test("複数展開: 別の項目を開いても、開いていた項目は閉じない", async ({ page }) => {
    await openSample(page, accordion);

    await trigger(page, "multi-panel-1").click();
    await trigger(page, "multi-panel-2").click();
    await expectOpen(page, "multi-panel-1");
    await expectOpen(page, "multi-panel-2");
  });

  test("単一展開は、同じページにある別の Accordion を閉じない", async ({ page }) => {
    await openSample(page, accordion);

    await trigger(page, "multi-panel-1").click();
    await trigger(page, "panel-1").click();
    await trigger(page, "panel-2").click();
    await expectOpen(page, "panel-2");
    await expectClosed(page, "panel-1");
    await expectOpen(page, "multi-panel-1");
    await expectOpen(page, "default-panel-1");
  });

  test("デフォルト展開の項目を閉じて、開き直せる", async ({ page }) => {
    await openSample(page, accordion);
    const before = await panelHeight(page, "default-panel-1");

    await trigger(page, "default-panel-1").click();
    await expectClosed(page, "default-panel-1");
    await trigger(page, "default-panel-1").click();
    await expectOpen(page, "default-panel-1");
    await expect.poll(() => panelHeight(page, "default-panel-1")).toBe(before);
  });

  test("キーボード: Enter と Space で開閉する", async ({ page }) => {
    await openSample(page, accordion);

    await trigger(page, "panel-1").focus();
    await page.keyboard.press("Enter");
    await expectOpen(page, "panel-1");
    await page.keyboard.press("Space");
    await expectClosed(page, "panel-1");
  });

  test("閉じた Panel の中には Tab が入らない。開くと入れる", async ({ page }) => {
    await openSample(page, accordion);
    await addLinks(page);

    await trigger(page, "panel-1").focus();
    await page.keyboard.press("Tab");
    expect(await focusedName(page)).toBe("panel-2"); // 閉じた panel-1 の中のリンクを飛ばす

    await page.keyboard.press("Enter");
    await expectOpen(page, "panel-2");
    await page.keyboard.press("Tab");
    expect(await focusedName(page)).toBe("link-in-panel-2");

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await expectClosed(page, "panel-2");
    await page.keyboard.press("Tab");
    expect(await focusedName(page)).toBe("panel-3");
  });

  test("対照: 閉じた Panel に inert が無いと、見えないリンクに Tab が入る", async ({ page }) => {
    const original = accordion.html.map((block) => block.code);
    const html = original.map((code) => code.replaceAll(" inert class=", " class="));
    expect(original.join("\n").split(" inert class=").length - 1).toBe(8);
    await openSample(page, accordion, { html });
    await addLinks(page);

    await trigger(page, "panel-1").focus();
    await page.keyboard.press("Tab");
    expect(await focusedName(page)).toBe("link-in-panel-1");
    expect(await panelHeight(page, "panel-1")).toBe(0);
  });

  test("開いたあとで幅が狭くなっても、中身が切れない", async ({ page }) => {
    await openSample(page, accordion, { viewport: { width: 1000, height: 700 } });

    await trigger(page, "panel-1").click();
    await expectOpen(page, "panel-1");
    // 開き終わったら、高さの上限を残さない
    await expect.poll(() => inlineMaxHeight(page, "panel-1")).toBe("");
    const wide = await panelHeight(page, "panel-1");

    await page.setViewportSize({ width: 320, height: 700 });
    await expect.poll(() => panelHeight(page, "panel-1")).toBeGreaterThan(wide);
    expect(await panelClipped(page, "panel-1")).toBe(false);
  });

  test("対照: 開いたあとに上限を残すと、幅が狭くなったとき下が切れる", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(accordion),
      "    panel._accordionTimer = setTimeout(function() { panel.style.maxHeight = ''; }, wait);\n",
      ""
    );
    await openSample(page, accordion, { scripts: [script], viewport: { width: 1000, height: 700 } });

    await trigger(page, "panel-1").click();
    await expect(trigger(page, "panel-1")).toHaveAttribute("aria-expanded", "true");
    await page.setViewportSize({ width: 320, height: 700 });
    await expect.poll(() => panelClipped(page, "panel-1")).toBe(true);
  });

  test("動きを減らす設定でなければ、高さが動いて開く", async ({ page }) => {
    await openSample(page, accordion, { reducedMotion: false });
    await recordTransitions(panel(page, "panel-1"));

    await trigger(page, "panel-1").click();
    await expectOpen(page, "panel-1");
    await expect.poll(() => inlineMaxHeight(page, "panel-1")).toBe("");
    expect(await transitions(page)).toContain("max-height");
  });

  test("動きを減らす設定では、動かさずにすぐ開く", async ({ page }) => {
    await openSample(page, accordion);
    await recordTransitions(panel(page, "panel-1"));

    expect(await maxHeightRightAfterClick(page, "panel-1")).toBe("");
    await expectOpen(page, "panel-1");
    expect(await transitions(page)).toEqual([]);
  });

  test("対照: 動きを減らす設定を見ないと、開いたあともしばらく上限が残る", async ({ page }) => {
    const script = replaceOnce(onlyScript(accordion), WAIT_LINE, WAIT_ALWAYS);
    await openSample(page, accordion, { scripts: [script] });

    expect(await maxHeightRightAfterClick(page, "panel-1")).toMatch(/^\d+px$/);
  });

  test("Dropdown と同じページに置いても、単一展開が崩れない", async ({ page }) => {
    const both: SampleParts = {
      html: [...accordion.html, ...dropdown.html],
      blockScripts: [...accordion.blockScripts, ...dropdown.blockScripts],
      css: [],
    };
    const errors = await openSample(page, both);

    await trigger(page, "panel-1").click();
    await expectOpen(page, "panel-1");

    // メニューを開いて閉じても、Accordion の開閉の状態は変わらない
    await page.locator("#menu-trigger").click();
    await expect(page.locator("#basic-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#basic-menu")).toBeHidden();
    await expectOpen(page, "panel-1");

    await trigger(page, "panel-2").click();
    await expectOpen(page, "panel-2");
    await expectClosed(page, "panel-1");
    expect(errors).toEqual([]);
  });
});

test.describe("Alert の見本（components/alert.md）", () => {
  const alerts = (page: Page): Locator => page.locator('[role="status"], [role="alert"]');
  const closeButton = (page: Page): Locator => page.locator('button[aria-label="閉じる"]');
  const closable = (page: Page): Locator => page.locator('[role="status"]').filter({ has: closeButton(page) });
  // opacity-0 は JavaScript が付けるので、HTML の class 属性からは拾えない
  const classes = ["opacity-0"];

  /** 閉じるボタンを押した直後（タイマーを 1 回まわしたあと）に、Alert がまだページにあるか */
  const thereRightAfterClick = (page: Page): Promise<boolean> =>
    closeButton(page).evaluate(async (button) => {
      const alertEl = button.closest('[role="status"]');
      (button as HTMLElement).click();
      await new Promise((done) => setTimeout(done, 0));
      return alertEl !== null && alertEl.isConnected;
    });

  test("閉じるボタンを押すと、フェードしてから消える", async ({ page }) => {
    const errors = await openSample(page, alertDoc, { classes, reducedMotion: false });
    await expect(alerts(page)).toHaveCount(6);
    await recordTransitions(closable(page));

    // 押した直後は、透明にし始めたところで、まだページにある
    expect(await thereRightAfterClick(page)).toBe(true);
    await expect(closable(page)).toHaveCount(0);
    expect(await transitions(page)).toContain("opacity");
    // ほかの Alert は残る
    await expect(alerts(page)).toHaveCount(5);
    expect(errors).toEqual([]);
  });

  test("動きを減らす設定では、待たずに消える", async ({ page }) => {
    await openSample(page, alertDoc, { classes });

    expect(await thereRightAfterClick(page)).toBe(false);
    await expect(alerts(page)).toHaveCount(5);
  });

  test("対照: 動きを減らす設定を見ないと、見えないまましばらく残る", async ({ page }) => {
    const script = replaceOnce(onlyScript(alertDoc), WAIT_LINE, WAIT_ALWAYS);
    await openSample(page, alertDoc, { classes, scripts: [script] });

    expect(await thereRightAfterClick(page)).toBe(true);
    await expect(closable(page)).toHaveCount(0);
  });

  test("キーボード: 閉じるボタンにフォーカスして Enter で閉じる", async ({ page }) => {
    await openSample(page, alertDoc, { classes });

    await closeButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(alerts(page)).toHaveCount(5);
    // 見本はフォーカスを動かさない。ボタンごと消えるので、フォーカスの位置は無くなる
    expect(await focusedName(page)).toBe("(なし)");
  });

  /** 閉じるボタンのアイコンの中心が、先頭のアイコン・メッセージの 1 行目の中心より、どれだけ下にあるか（px） */
  const closeIconOffset = (page: Page): Promise<{ fromIcon: number; fromFirstLine: number }> =>
    closable(page).evaluate((alertEl) => {
      const middle = (selector: string): number => {
        const box = alertEl.querySelector(selector)?.getBoundingClientRect();
        return box ? box.top + box.height / 2 : NaN;
      };
      // 1 行目の中心は、文字の形（フォント）に左右されないよう、行の高さから求める
      const message = alertEl.querySelector("p");
      const firstLine = message
        ? message.getBoundingClientRect().top + parseFloat(getComputedStyle(message).lineHeight) / 2
        : NaN;
      return {
        fromIcon: middle("button svg") - middle(":scope > svg"),
        fromFirstLine: middle("button svg") - firstLine,
      };
    });

  test("閉じるボタンのアイコンは、先頭のアイコンと同じ高さで、メッセージの 1 行目の中央にある", async ({ page }) => {
    await openSample(page, alertDoc, { classes });

    const offset = await closeIconOffset(page);
    expect(offset.fromIcon).toBeCloseTo(0, 1);
    expect(Math.abs(offset.fromFirstLine)).toBeLessThan(1);
  });

  test("対照: 閉じるボタンを下げないと、アイコンが先頭のアイコンより 4px 上にずれる", async ({ page }) => {
    const html = alertDoc.html.map((block) => block.code);
    html[5] = replaceOnce(html[5], 'flex-shrink-0 mt-1">', 'flex-shrink-0">');
    await openSample(page, alertDoc, { classes, html });

    expect((await closeIconOffset(page)).fromIcon).toBeCloseTo(-4, 1);
  });
});

test.describe("Copy Button の見本（components/copy-button.md）", () => {
  /** 0: Medium / 1: Small / 2: コードブロックでの使用例 */
  const buttons = (page: Page): Locator => page.locator("button.copy-button");

  interface CopyState {
    label: string | null;
    copied: boolean;
    /** 「コピーのアイコン / チェックのアイコン」の不透明度 */
    icons: string;
  }
  const IDLE: CopyState = { label: "コピー", copied: false, icons: "1 / 0" };
  const DONE: CopyState = { label: "コピーしました", copied: true, icons: "0 / 1" };

  const state = (button: Locator): Promise<CopyState> =>
    button.evaluate((el) => ({
      label: el.getAttribute("aria-label"),
      copied: el.classList.contains("copied"),
      icons: ["cb-icon-copy", "cb-icon-check"]
        .map((name) => {
          const icon = el.querySelector(`.${name}`);
          return icon ? getComputedStyle(icon).opacity : "(なし)";
        })
        .join(" / "),
    }));

  /** クリップボードへの書き込みを、成功または失敗する代役に差し替える。書こうとした文字列は window.__written に残る */
  async function stubClipboard(page: Page, outcome: "ok" | "fail"): Promise<void> {
    await page.evaluate((result) => {
      const written: string[] = [];
      (window as unknown as { __written: string[] }).__written = written;
      navigator.clipboard.writeText = (text: string) => {
        written.push(text);
        return result === "ok" ? Promise.resolve() : Promise.reject(new Error("denied"));
      };
    }, outcome);
  }

  const written = (page: Page): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { __written: string[] }).__written);

  test("最初は、コピーのアイコンだけが見えている", async ({ page }) => {
    const errors = await openSample(page, copyButton);

    await expect(buttons(page)).toHaveCount(3);
    for (const index of [0, 1, 2]) {
      await expect.poll(() => state(buttons(page).nth(index))).toEqual(IDLE);
    }
    expect(errors).toEqual([]);
  });

  test("押すと、クリップボードに入り、完了の表示になる", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
    const errors = await openSample(page, copyButton);

    await buttons(page).nth(0).click();
    await expect.poll(() => state(buttons(page).nth(0))).toEqual(DONE);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("対象テキスト");

    // コードブロックでの使用例は、コードの中身をコピーする
    await buttons(page).nth(2).click();
    await expect.poll(() => state(buttons(page).nth(2))).toEqual(DONE);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("npm install melta-ui");
    expect(errors).toEqual([]);
  });

  test("Small のボタンも、押すと同じように動く", async ({ page }) => {
    await openSample(page, copyButton);
    await stubClipboard(page, "ok");

    await buttons(page).nth(1).click();
    await expect.poll(() => state(buttons(page).nth(1))).toEqual(DONE);
    expect(await written(page)).toEqual(["対象テキスト"]);
    // 押していないボタンは変わらない
    expect(await state(buttons(page).nth(0))).toEqual(IDLE);
  });

  test("2 秒たつと、元の表示に戻る", async ({ page }) => {
    await openSample(page, copyButton);
    await stubClipboard(page, "ok");
    const button = buttons(page).nth(0);
    // aria-label が変わった時刻を、ページの中で記録する
    await button.evaluate((el) => {
      const changes: Array<[string | null, number]> = [];
      (window as unknown as { __labels: Array<[string | null, number]> }).__labels = changes;
      new MutationObserver(() => changes.push([el.getAttribute("aria-label"), performance.now()])).observe(el, {
        attributes: true,
        attributeFilter: ["aria-label"],
      });
    });

    await button.click();
    await expect.poll(() => state(button)).toEqual(DONE);
    await expect.poll(() => state(button), { timeout: 6000 }).toEqual(IDLE);

    const changes = await page.evaluate(
      () => (window as unknown as { __labels: Array<[string | null, number]> }).__labels
    );
    expect(changes.map(([label]) => label)).toEqual(["コピーしました", "コピー"]);
    const elapsed = changes[1][1] - changes[0][1];
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(4000);
  });

  /**
   * 押して、完了の表示の間（1 秒後）にもう一度押し、表示が戻るまで待つ。
   * 時間をテストとの通信に左右されずに測れるよう、押すところから戻るところまでをページの中で行う。
   */
  const pressTwice = (
    button: Locator
  ): Promise<{ doneAtSecondPress: boolean; elapsedFromSecondPress: number; label: string | null }> =>
    button.evaluate(async (el) => {
      const backToIdle = new Promise<number>((done) => {
        new MutationObserver(() => {
          if (!el.classList.contains("copied")) done(performance.now());
        }).observe(el, { attributes: true, attributeFilter: ["class"] });
      });
      (el as HTMLElement).click();
      await new Promise((done) => setTimeout(done, 1000));
      const doneAtSecondPress = el.classList.contains("copied");
      (el as HTMLElement).click();
      const secondPress = performance.now();
      const elapsedFromSecondPress = (await backToIdle) - secondPress;
      return { doneAtSecondPress, elapsedFromSecondPress, label: el.getAttribute("aria-label") };
    });

  test("完了の表示の間にもう一度押すと、そこから 2 秒たって元の表示に戻る", async ({ page }) => {
    await openSample(page, copyButton);
    await stubClipboard(page, "ok");
    const button = buttons(page).nth(0);

    const result = await pressTwice(button);

    expect(result.doneAtSecondPress).toBe(true);
    // 1 回目から 2 秒の時点では戻らない。2 回目に押してから 2 秒たって戻る
    expect(result.elapsedFromSecondPress).toBeGreaterThanOrEqual(1900);
    expect(result.elapsedFromSecondPress).toBeLessThan(4000);
    expect(result.label).toBe("コピー");
    expect(await written(page)).toHaveLength(2);
    // アイコンの表示は、クラスが外れた次の描画で切り替わる。待って確かめる
    await expect.poll(() => state(button)).toEqual(IDLE);
  });

  test("対照: 前のタイマーを止めないと、1 回目から 2 秒の時点で戻ってしまう", async ({ page }) => {
    const script = replaceOnce(onlyScript(copyButton), "    clearTimeout(button._copyTimer);\n", "");
    await openSample(page, copyButton, { scripts: [script] });
    await stubClipboard(page, "ok");

    const result = await pressTwice(buttons(page).nth(0));

    expect(result.doneAtSecondPress).toBe(true);
    expect(result.elapsedFromSecondPress).toBeLessThan(1900);
  });

  test("対照: 完了の表示の間に aria-label を覚え直すと、元に戻らない", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(copyButton),
      "if (!button._copyLabel) button._copyLabel = button.getAttribute('aria-label');",
      "button._copyLabel = button.getAttribute('aria-label');"
    );
    await openSample(page, copyButton, { scripts: [script] });
    await stubClipboard(page, "ok");
    const button = buttons(page).nth(0);

    const result = await pressTwice(button);

    expect(result.label).toBe("コピーしました");
    await expect.poll(() => state(button)).toEqual({ label: "コピーしました", copied: false, icons: "1 / 0" });
  });

  test("コピーに失敗したときは、完了の表示にしない", async ({ page }) => {
    const errors = await openSample(page, copyButton);
    await stubClipboard(page, "fail");
    const button = buttons(page).nth(0);

    await button.click();
    await expect.poll(() => written(page)).toEqual(["対象テキスト"]);
    await page.waitForTimeout(200);
    expect(await state(button)).toEqual(IDLE);
    expect(errors).toEqual([]);
  });

  test("対照: 失敗を握りつぶしてから続けると、失敗しても完了の表示になる", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(copyButton),
      "navigator.clipboard.writeText(text).then(function() {",
      "navigator.clipboard.writeText(text).catch(function() {}).then(function() {"
    );
    await openSample(page, copyButton, { scripts: [script] });
    await stubClipboard(page, "fail");
    const button = buttons(page).nth(0);

    await button.click();
    await expect.poll(() => state(button)).toEqual(DONE);
  });

  test("クリップボードが使えない環境では、何も起きない", async ({ page }) => {
    const errors = await openSample(page, copyButton);
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
    const button = buttons(page).nth(0);

    await button.click();
    await page.waitForTimeout(200);
    expect(await state(button)).toEqual(IDLE);
    expect(errors).toEqual([]);
  });

  test("対照: クリップボードの有無を見ないと、使えない環境でエラーになる", async ({ page }) => {
    const script = replaceOnce(onlyScript(copyButton), "  if (!navigator.clipboard) return;\n", "");
    const errors = await openSample(page, copyButton, { scripts: [script] });
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));

    await buttons(page).nth(0).click();
    await expect.poll(() => errors.length).toBe(1);
    expect(errors[0]).toContain("writeText");
  });

  /** コードブロックでの使用例のボタンが、ブロックのどこにあるか */
  const placement = (page: Page): Promise<{ position: string; top: number; right: number }> =>
    buttons(page)
      .nth(2)
      .evaluate((el) => {
        const box = el.getBoundingClientRect();
        const block = (el.parentElement ?? el).getBoundingClientRect();
        return {
          position: getComputedStyle(el).position,
          top: Math.round(box.top - block.top),
          right: Math.round(block.right - box.right),
        };
      });

  test("コードブロックでの使用例では、ボタンがブロックの右上に来る", async ({ page }) => {
    await openSample(page, copyButton);

    expect(await placement(page)).toEqual({ position: "absolute", top: 12, right: 12 });
  });

  test("対照: 位置を Tailwind の absolute で指定すると、§6 の CSS に負けて右上に来ない", async ({ page }) => {
    const html = copyButton.html.map((block) => block.code);
    html[2] = replaceOnce(html[2], "position:absolute;", "");
    html[2] = replaceOnce(html[2], 'class="copy-button top-3', 'class="copy-button absolute top-3');
    await openSample(page, copyButton, { html });

    expect((await placement(page)).position).toBe("relative");
  });
});

test.describe("Dropdown の見本（components/dropdown.md）", () => {
  const menuTrigger = (page: Page, index: number): Locator => page.locator('[aria-haspopup="true"]').nth(index);
  const menu = (page: Page, index: number): Locator => page.locator('[role="menu"]').nth(index);
  const items = (page: Page, index: number): Locator => menu(page, index).locator('[role="menuitem"]');

  // 開いたメニューが次の見本のボタンに重ならないよう、見本の間を空ける
  const css = ".doc-sample { margin-bottom: 20rem; }";
  // ページの先頭に置く、開いた状態の別の部品
  const OTHER = '<button type="button" id="other-part" aria-expanded="true">開いている別の部品</button>';
  // ページの先頭に置く、別の実装のメニュー。role="menu" と hidden を同じように使い、開閉は自分の処理で行う
  const OTHER_MENU = [
    '<button type="button" id="other-trigger" aria-expanded="false" aria-controls="other-menu">別の実装のメニュー</button>',
    '<div id="other-menu" role="menu" class="hidden"><button type="button" role="menuitem">別の実装の項目</button></div>',
    "<script>",
    "  document.getElementById('other-trigger').addEventListener('click', function() {",
    "    var open = document.getElementById('other-menu').classList.toggle('hidden') === false;",
    "    this.setAttribute('aria-expanded', open ? 'true' : 'false');",
    "  });",
    "</script>",
  ].join("\n");
  // ページの先頭に置く、2 つのボタンから開閉する 1 つのメニュー。開閉は見本の toggleMenu で行う
  const SHARED_MENU = [
    '<button type="button" id="shared-a" aria-expanded="false" aria-controls="shared-menu" onclick="toggleMenu(\'shared-menu\', this)">ボタン A</button>',
    '<button type="button" id="shared-b" aria-expanded="false" aria-controls="shared-menu" onclick="toggleMenu(\'shared-menu\', this)">ボタン B</button>',
    '<div id="shared-menu" role="menu" class="hidden"><button type="button" role="menuitem">共有の項目</button></div>',
  ].join("\n");
  /** メニューの外の、何も無い場所をクリックする */
  const clickOutside = (page: Page): Promise<void> => page.mouse.click(900, 600);

  test("ボタンで開き、最初の項目にフォーカスが移る", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css });

    await expect(menu(page, 0)).toBeHidden();
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "true");
    await expect(items(page, 0).first()).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("Escape で閉じ、フォーカスがボタンに戻る", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
    await expect(menuTrigger(page, 0)).toBeFocused();
  });

  test("メニューの外をクリックすると閉じる", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await clickOutside(page);
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
  });

  test("ボタンをもう一度押すと閉じる", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
  });

  test("別のメニューを開くと、開いていたメニューが閉じる", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await menuTrigger(page, 1).click();
    await expect(menu(page, 1)).toBeVisible();
    await expect(menuTrigger(page, 1)).toHaveAttribute("aria-expanded", "true");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
  });

  test("矢印キー・Home・End で項目を移動する", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await menuTrigger(page, 0).click();
    await expect(items(page, 0)).toHaveCount(3);
    await expect(items(page, 0).nth(0)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items(page, 0).nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items(page, 0).nth(2)).toBeFocused();
    await page.keyboard.press("ArrowDown"); // 末尾の次は先頭
    await expect(items(page, 0).nth(0)).toBeFocused();
    await page.keyboard.press("ArrowUp"); // 先頭の前は末尾
    await expect(items(page, 0).nth(2)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(items(page, 0).nth(0)).toBeFocused();
  });

  test("開閉しても、ページにあるほかの部品の aria-expanded を書き換えない", async ({ page }) => {
    await openSample(page, dropdown, { css, before: OTHER });
    const other = page.locator("#other-part");

    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await expect(other).toHaveAttribute("aria-expanded", "true");

    // Escape では、文書の先頭にある別の部品ではなく、メニューを開いたボタンへ戻る
    await page.keyboard.press("Escape");
    await expect(menuTrigger(page, 0)).toBeFocused();
    await expect(other).toHaveAttribute("aria-expanded", "true");

    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await clickOutside(page);
    await expect(menu(page, 0)).toBeHidden();
    await expect(other).toHaveAttribute("aria-expanded", "true");
  });

  test("対照: ページ全体の aria-expanded を戻すと、ほかの部品が閉じた扱いになる", async ({ page }) => {
    const closeAll = "openDropdownMenus().forEach(closeDropdownMenu);";
    const script = replaceOnce(
      onlyScript(dropdown),
      closeAll,
      `${closeAll}\n  document.querySelectorAll('[aria-expanded]').forEach(function(btn) { btn.setAttribute('aria-expanded', 'false'); });`
    );
    await openSample(page, dropdown, { css, before: OTHER, scripts: [script] });

    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await expect(page.locator("#other-part")).toHaveAttribute("aria-expanded", "false");
  });

  test("別の実装のメニューには触らない", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css, before: OTHER_MENU });
    const otherTrigger = page.locator("#other-trigger");
    const otherMenu = page.locator("#other-menu");
    const sampleMenu = page.locator("#basic-menu");

    // 別の実装がメニューを開いたクリックで、そのメニューを閉じない
    await otherTrigger.click();
    await expect(otherMenu).toBeVisible();
    await expect(otherTrigger).toHaveAttribute("aria-expanded", "true");

    // 見本のメニューを開いて、外側のクリックで閉じても、別の実装のメニューはそのまま
    await menuTrigger(page, 0).click();
    await expect(sampleMenu).toBeVisible();
    await expect(otherMenu).toBeVisible();
    await clickOutside(page);
    await expect(sampleMenu).toBeHidden();
    await expect(otherMenu).toBeVisible();
    await expect(otherTrigger).toHaveAttribute("aria-expanded", "true");

    // 別の実装のメニューの中のキー操作を、横取りしない
    await otherMenu.locator('[role="menuitem"]').focus();
    await page.keyboard.press("Escape");
    await expect(otherMenu).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("対照: 自分が開いたメニューに絞らないと、別の実装のメニューを Escape で閉じてしまう", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), "    return menu._trigger;\n", "    return true;\n");
    await openSample(page, dropdown, { css, before: OTHER_MENU, scripts: [script] });
    const otherMenu = page.locator("#other-menu");

    await page.locator("#other-trigger").click();
    await expect(otherMenu).toBeVisible();
    await otherMenu.locator('[role="menuitem"]').focus();
    await page.keyboard.press("Escape");
    await expect(otherMenu).toBeHidden();
  });

  test("1 つのメニューを 2 つのボタンで開閉しても、開いたボタンの aria-expanded が残らない", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css, before: SHARED_MENU });
    const a = page.locator("#shared-a");
    const b = page.locator("#shared-b");
    const shared = page.locator("#shared-menu");

    // A で開いて、B で閉じる
    await a.click();
    await expect(shared).toBeVisible();
    await expect(a).toHaveAttribute("aria-expanded", "true");
    await b.click();
    await expect(shared).toBeHidden();
    await expect(a).toHaveAttribute("aria-expanded", "false");
    await expect(b).toHaveAttribute("aria-expanded", "false");

    // B で開くと、B が開いた扱いになる。Escape で閉じると、フォーカスは B に戻る
    await b.click();
    await expect(shared).toBeVisible();
    await expect(a).toHaveAttribute("aria-expanded", "false");
    await expect(b).toHaveAttribute("aria-expanded", "true");
    await expect(shared.locator('[role="menuitem"]')).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(shared).toBeHidden();
    await expect(b).toHaveAttribute("aria-expanded", "false");
    await expect(b).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: 閉じる前に Trigger を覚え直すと、開いたボタンの aria-expanded が true のまま残る", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "  if (isOpen && !menu._trigger) menu._trigger = trigger;\n",
      "  menu._trigger = trigger;\n"
    );
    await openSample(page, dropdown, { css, before: SHARED_MENU, scripts: [script] });
    const shared = page.locator("#shared-menu");

    await page.locator("#shared-a").click();
    await expect(shared).toBeVisible();
    await page.locator("#shared-b").click();
    await expect(shared).toBeHidden();
    await expect(page.locator("#shared-a")).toHaveAttribute("aria-expanded", "true");
  });

  test("HTML で最初から開いているメニューを、ボタンで閉じられる", async ({ page }) => {
    // 1 つ目の見本を、開いた状態の HTML に書き換える
    const opened = replaceOnce(
      replaceOnce(dropdown.html[0].code, 'aria-expanded="false"', 'aria-expanded="true"'),
      'class="hidden ',
      'class="'
    );
    const html = [opened, ...dropdown.html.slice(1).map((block) => block.code)];
    await openSample(page, dropdown, { css, html });

    await expect(menu(page, 0)).toBeVisible();
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
  });
});
