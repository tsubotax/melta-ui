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
 * - Dropdown: 開閉しても、ページにあるほかの部品（aria-expanded を持つ部品、別の実装のメニュー）に触らない。
 *   アイテムの選択と Tab で閉じる。選べないアイテムは押しても何も起きない。処理した Escape を外側の部品に渡さない。
 *   かな漢字変換を取り消す Escape では閉じない。
 *   メニューの余白を押して、フォーカスがメニューを含む領域へ移ったあとも、Escape と Tab が効く。
 *   メニューの外は、クリックと右クリックで閉じる。押した時点では閉じない
 * - Tabs: クリックでも矢印キーでも、選んだタブとパネルが一緒に切り替わる。選べないタブは飛ばす
 * - Date Picker: 処理した Escape を外側の部品に渡さない。かな漢字変換を取り消す Escape では閉じない。
 *   Tab でカレンダーの外へ出ると閉じる。外側を押した時点では閉じない。
 *   矢印キーと PageUp・PageDown で、月の端を越えて移る。日付を選ぶと、フォーカスがボタンに戻る。
 *   開くたびに、選択済みの日付か今日から始まる。フォームの中に置いても、日付を選んだだけでは送信しない
 * - Dropdown・Date Picker: スクロールの端で開いたあとも、隣のボタンが 1 回のクリックで動く
 *
 * Toast は sample-toast-browser.spec.ts、Modal は sample-modal-browser.spec.ts が見る。
 *
 * 「対照」と付いた検査は、守りを 1 つ外すと不具合が実際に起きることを確かめる。
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  docPaths,
  missingFunctions,
  parseDocSample,
  readDocSample,
  replaceOnce,
} from "./support/doc-samples.js";
import {
  COMPOSING,
  KEYCODE_229,
  ORIGIN,
  WAIT_ALWAYS,
  WAIT_LINE,
  afterTimers,
  countOuterEscapes,
  focusedName,
  kindsInPage,
  onlyScript,
  openSample,
  outerEscapes,
  recordTransitions,
  sendComposingEscape,
  transitions,
  type ComposingMark,
  type SampleParts,
} from "./support/sample-page.js";

const samples = docPaths().map(readDocSample);
const withHandlers = samples.filter((s) => s.handlers.some((h) => h.calls.length > 0));

const accordion = readDocSample("components/accordion.md");
const alertDoc = readDocSample("components/alert.md");
const copyButton = readDocSample("components/copy-button.md");
const datepicker = readDocSample("components/datepicker.md");
const dropdown = readDocSample("components/dropdown.md");
const tabsDoc = readDocSample("components/tabs.md");

// かな漢字変換を取り消す Escape を見分ける条件（Dropdown と Date Picker の JavaScript に同じ書き方がある）
const COMPOSING_GUARD = " && !e.isComposing && e.keyCode !== 229";

/** スクロールする領域の最後に、部品と、その隣のボタンを並べた HTML。部品が開くと、領域の中身がその分だけ伸びる */
const atScrollEnd = (part: string): string =>
  [
    '<div id="region" tabindex="0" style="position: relative; height: 20rem; overflow-y: auto">',
    '<div style="height: 30rem"></div>',
    '<div style="display: flex; gap: 20rem; align-items: flex-end">',
    part,
    '<button type="button" id="next-button">隣のボタン</button>',
    "</div>",
    "</div>",
  ].join("\n");

/**
 * atScrollEnd の部品を開いたあとで、隣のボタンを 1 回だけクリックする。返り値は、ボタンに届いたクリックの回数。
 * クリックの前に、ボタンが領域の上のほうに来るまでスクロールする。部品が閉じると、領域の中身が縮んで、この位置が変わる
 */
async function clickNextButton(page: Page): Promise<number> {
  const next = page.locator("#next-button");
  await next.evaluate((button) => {
    const counter = window as unknown as { __clicks: number };
    counter.__clicks = 0;
    button.addEventListener("click", () => {
      counter.__clicks += 1;
    });
    button.scrollIntoView({ block: "start" });
  });
  const box = await next.boundingBox();
  if (!box) throw new Error("隣のボタンが表示されていません");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  return page.evaluate(() => (window as unknown as { __clicks: number }).__clicks);
}

/** 見本の HTML を <form> で包む */
const inForm = (html: string): string => `<form id="wrap-form" action="/submitted">\n${html}\n</form>`;

/** フォームが送信されようとした回数を数え始める。ページが移動しないよう、送信そのものは止める。返り値は、回数を読む関数 */
async function countSubmits(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const counter = window as unknown as { __submits: number };
    counter.__submits = 0;
    (document.getElementById("wrap-form") as HTMLFormElement).addEventListener("submit", (event) => {
      counter.__submits += 1;
      event.preventDefault();
    });
  });
  return () => page.evaluate(() => (window as unknown as { __submits: number }).__submits);
}

test.describe("文書の見本: 実ブラウザで読み込む", () => {
  test("検査の対象になる文書がある", () => {
    expect(withHandlers.map((s) => s.path)).toEqual(
      expect.arrayContaining([
        "components/accordion.md",
        "components/alert.md",
        "components/copy-button.md",
        "components/datepicker.md",
        "components/dropdown.md",
        "components/modal.md",
        "components/sidebar.md",
        "components/tabs.md",
        "components/toast.md",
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
  const buttons = (page: Page): Locator => page.locator('button[onclick^="copy"]');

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
      icons: [...el.querySelectorAll("svg")].map((icon) => getComputedStyle(icon).opacity).join(" / "),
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

  test("対照: ほかの見本と同じ relative を残すと、absolute に勝って右上に来ない", async ({ page }) => {
    const html = copyButton.html.map((block) => block.code);
    html[2] = replaceOnce(html[2], 'class="group absolute top-3', 'class="group relative absolute top-3');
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
  /** 見本の JavaScript に、メニューの外を押した時点（mousedown）で閉じる処理を足したもの。対照で使う */
  const closingOnPress = (): string =>
    [
      onlyScript(dropdown),
      "document.addEventListener('mousedown', function(e) {",
      "  openDropdownMenus().forEach(function(menu) {",
      "    if (!menu.contains(e.target) && !menu._trigger.contains(e.target)) closeDropdownMenu(menu);",
      "  });",
      "});",
    ].join("\n");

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

    // A で開いて、B を右クリックしても閉じる
    await a.click();
    await expect(shared).toBeVisible();
    await b.click({ button: "right" });
    await expect(shared).toBeHidden();
    await expect(a).toHaveAttribute("aria-expanded", "false");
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

  test("対照: 外側を押した時点で閉じると、もう 1 つのボタンを押したときに、閉じたメニューが開き直す", async ({ page }) => {
    await openSample(page, dropdown, { css, before: SHARED_MENU, scripts: [closingOnPress()] });
    const shared = page.locator("#shared-menu");

    await page.locator("#shared-a").click();
    await expect(shared).toBeVisible();
    await page.locator("#shared-b").click();
    // B を押した時点で閉じ、続くクリックで、B から開き直す
    await expect(shared).toBeVisible();
    await expect(page.locator("#shared-b")).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#shared-a")).toHaveAttribute("aria-expanded", "false");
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

  /** 見本のアイテムが出す alert を受けて、その文を集める */
  const collectDialogs = (page: Page): string[] => {
    const messages: string[] = [];
    page.on("dialog", (dialog) => {
      messages.push(dialog.message());
      void dialog.accept();
    });
    return messages;
  };
  /** 1 つ目の見本の HTML を first に替えた、見本の HTML */
  const withFirst = (first: string): string[] => [first, ...dropdown.html.slice(1).map((block) => block.code)];
  /** フォーカスを受けられる領域（スクロールする本文などの代わり）で、1 つ目の見本を包んだ HTML */
  const inRegion = (): string[] => withFirst(`<div id="region" tabindex="0">\n${dropdown.html[0].code}\n</div>`);

  test("アイテムを選ぶと、アイテムの処理が動いてから閉じ、フォーカスがボタンに戻る", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css });
    const dialogs = collectDialogs(page);

    // マウスで選ぶ。1 つ目の見本のアイテムは、押すと alert を出す
    await menuTrigger(page, 0).click();
    await items(page, 0).nth(1).click();
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
    await expect(menuTrigger(page, 0)).toBeFocused();
    expect(dialogs).toEqual(["複製"]);

    // キーボードで選ぶ
    await page.keyboard.press("Enter");
    await expect(items(page, 0).first()).toBeFocused();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toBeFocused();
    expect(dialogs).toEqual(["複製", "共有"]);
    expect(errors).toEqual([]);
  });

  test("対照: アイテムの選択を見ないと、選んだあともメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "    if (!e.target.closest('[role=\"menuitem\"]')) return;\n",
      "    return;\n"
    );
    await openSample(page, dropdown, { css, scripts: [script] });
    const dialogs = collectDialogs(page);

    await menuTrigger(page, 0).click();
    await items(page, 0).nth(1).click();
    expect(dialogs).toEqual(["複製"]);
    await expect(menu(page, 0)).toBeVisible();
  });

  // 1 つ目の見本の「複製」の処理を、その時点でメニューが開いているかを記録するものに替える
  const RECORD_OPEN =
    "onclick=\"window.__menuWasOpen = !document.getElementById('basic-menu').classList.contains('hidden')\"";
  const recordingFirst = (): string[] =>
    withFirst(replaceOnce(dropdown.html[0].code, "onclick=\"alert('複製')\"", RECORD_OPEN));
  /** 「複製」を選ぶ。返り値は、「複製」の処理が動いた時点で、メニューが開いていたか */
  const menuOpenWhenItemRan = async (page: Page): Promise<boolean> => {
    await menuTrigger(page, 0).click();
    await items(page, 0).nth(1).click();
    await expect(menu(page, 0)).toBeHidden();
    return page.evaluate(() => (window as unknown as { __menuWasOpen: boolean }).__menuWasOpen);
  };

  test("アイテムの処理が動く時点では、メニューはまだ開いている", async ({ page }) => {
    await openSample(page, dropdown, { css, html: recordingFirst() });

    expect(await menuOpenWhenItemRan(page)).toBe(true);
  });

  test("対照: 選択をキャプチャで受けると、アイテムの処理より先にメニューが閉じる", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "    if (hadFocus) menu._trigger.focus();\n  });\n});",
      "    if (hadFocus) menu._trigger.focus();\n  });\n}, true);"
    );
    await openSample(page, dropdown, { css, html: recordingFirst(), scripts: [script] });

    expect(await menuOpenWhenItemRan(page)).toBe(false);
  });

  // ページの先頭に置く、アイテムの処理がフォーカスを移す先（モーダルの中の入力欄などの代わり）
  const ELSEWHERE = '<button type="button" id="elsewhere">アイテムの処理がフォーカスを移す先</button>';

  /** 2 つ目の見本の最初のアイテムに、#elsewhere へフォーカスを移す処理を付けてから、そのアイテムを選ぶ */
  const chooseItemThatMovesFocus = async (page: Page): Promise<void> => {
    await items(page, 1)
      .first()
      .evaluate((item) => {
        item.addEventListener("click", () => (document.getElementById("elsewhere") as HTMLElement).focus());
      });
    await menuTrigger(page, 1).click();
    await items(page, 1).first().click();
    await expect(menu(page, 1)).toBeHidden();
  };

  test("アイテムの処理がフォーカスを移したときは、ボタンに戻さない", async ({ page }) => {
    await openSample(page, dropdown, { css, before: ELSEWHERE });

    await chooseItemThatMovesFocus(page);
    await expect(page.locator("#elsewhere")).toBeFocused();
  });

  test("対照: いつもボタンに戻すと、アイテムの処理が移したフォーカスを奪う", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "    if (hadFocus) menu._trigger.focus();\n",
      "    menu._trigger.focus();\n"
    );
    await openSample(page, dropdown, { css, before: ELSEWHERE, scripts: [script] });

    await chooseItemThatMovesFocus(page);
    await expect(menuTrigger(page, 1)).toBeFocused();
  });

  test("Tab で次の要素へ移ると閉じる。Shift+Tab では、前の要素へ戻って閉じる", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    await page.keyboard.press("Tab");
    // フォーカスは、開いたボタンに戻らずに、次の部品（2 つ目の見本のボタン）へ進む
    await expect(menuTrigger(page, 1)).toBeFocused();
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");

    await page.keyboard.press("Enter");
    await expect(items(page, 1).first()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(menuTrigger(page, 1)).toBeFocused();
    await expect(menu(page, 1)).toBeHidden();
    await expect(menuTrigger(page, 1)).toHaveAttribute("aria-expanded", "false");
  });

  test("対照: Tab のあとに閉じないと、フォーカスが出たあともメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "        if (!menu.contains(document.activeElement)) closeDropdownMenu(menu);\n",
      ""
    );
    await openSample(page, dropdown, { css, scripts: [script] });

    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(menuTrigger(page, 1)).toBeFocused();
    await afterTimers(page);
    await expect(menu(page, 0)).toBeVisible();
  });

  /** 1 つ目の見本のアイテムを、すべて選べない状態にした HTML */
  const allDisabled = (): string[] => {
    const first = dropdown.html[0].code.replaceAll('role="menuitem"', 'role="menuitem" aria-disabled="true"');
    const count = first.split('aria-disabled="true"').length - 1;
    if (count !== 3) throw new Error(`選べない状態にしたアイテムが ${count} 個あります（3 個のはず）`);
    return withFirst(first);
  };

  /** 選べるアイテムが無いメニューを開く。フォーカスは、開いたボタンに残る */
  const openMenuWithoutChoices = async (page: Page): Promise<void> => {
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await expect(menuTrigger(page, 0)).toBeFocused();
  };

  test("選べるアイテムが無いメニューも、Tab と Escape で閉じられる", async ({ page }) => {
    await openSample(page, dropdown, { css, html: allDisabled() });
    await countOuterEscapes(page);

    await openMenuWithoutChoices(page);
    await page.keyboard.press("Tab");
    await expect(menuTrigger(page, 1)).toBeFocused();
    await expect(menu(page, 0)).toBeHidden();

    await openMenuWithoutChoices(page);
    await page.keyboard.press("Escape");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toBeFocused();
    expect(await outerEscapes(page)).toBe(0);
  });

  test("対照: Tab をメニューの中だけで見ると、選べるアイテムが無いメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      " && !menu._trigger.contains(e.target)) return;\n",
      ") return;\n"
    );
    await openSample(page, dropdown, { css, html: allDisabled(), scripts: [script] });

    await openMenuWithoutChoices(page);
    await page.keyboard.press("Tab");
    await expect(menuTrigger(page, 1)).toBeFocused();
    await afterTimers(page);
    await expect(menu(page, 0)).toBeVisible();
  });

  /**
   * 1 つ目のメニューを開いて、アイテムの無い余白（上端）を押す。メニューは開いたまま。
   * フォーカスは、メニューを含む要素のうち、フォーカスを受けられるいちばん近いもの（focus）へ移る。無ければ、どこにも無くなる
   */
  const openAndPressPadding = async (page: Page, focus = "(なし)"): Promise<void> => {
    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    await menu(page, 0).click({ position: { x: 20, y: 2 } });
    await expect(menu(page, 0)).toBeVisible();
    expect(await focusedName(page)).toBe(focus);
  };

  test("メニューの余白を押して、フォーカスがどこにも無くなったあとも、Tab で閉じる", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css });

    await openAndPressPadding(page);
    await page.keyboard.press("Tab");
    // フォーカスは、押した位置の次の部品（2 つ目の見本のボタン）へ進む
    await expect(menuTrigger(page, 1)).toBeFocused();
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: フォーカスがどこにも無いときの Tab を見ないと、余白を押したあとのメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "!e.target.contains(menu) && !menu.contains(e.target)",
      "!menu.contains(e.target)"
    );
    await openSample(page, dropdown, { css, scripts: [script] });

    await openAndPressPadding(page);
    await page.keyboard.press("Tab");
    await expect(menuTrigger(page, 1)).toBeFocused();
    await afterTimers(page);
    await expect(menu(page, 0)).toBeVisible();
  });

  test("メニューを含む領域（スクロールする本文など）へフォーカスが移ったあとも、Tab で閉じる", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css, html: inRegion() });

    // 余白を押すと、フォーカスは、どこにも無くなる代わりに、メニューを含む領域へ移る
    await openAndPressPadding(page, "region");
    await page.keyboard.press("Tab");
    await expect.poll(() => focusedName(page)).not.toBe("region");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: Tab を、フォーカスがどこにも無いときしか見ないと、領域へ移ったあとのメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), "!e.target.contains(menu) && ", "e.target !== document.body && ");
    await openSample(page, dropdown, { css, html: inRegion(), scripts: [script] });

    await openAndPressPadding(page, "region");
    await page.keyboard.press("Tab");
    await expect.poll(() => focusedName(page)).not.toBe("region");
    await afterTimers(page);
    await expect(menu(page, 0)).toBeVisible();
  });

  const ESCAPE_SCOPE =
    "      return e.target.contains(menu) || menu.contains(e.target) || menu._trigger.contains(e.target);\n";

  test("対照: Escape をボタンの上で見ないと、選べるアイテムが無いメニューを閉じられない", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      ESCAPE_SCOPE,
      "      return e.target.contains(menu) || menu.contains(e.target);\n"
    );
    await openSample(page, dropdown, { css, html: allDisabled(), scripts: [script] });
    await countOuterEscapes(page);

    await openMenuWithoutChoices(page);
    await page.keyboard.press("Escape");
    // メニューは閉じず、Escape は外側の部品に届く
    await expect.poll(() => outerEscapes(page)).toBe(1);
    await expect(menu(page, 0)).toBeVisible();
  });

  /** メニューを開いて、上の余白（アイテムの外）を押す。メニューは開いたままで、フォーカスはどこにも無くなる */
  const pressMenuPadding = async (page: Page): Promise<void> => {
    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    const box = await menu(page, 0).boundingBox();
    if (!box) throw new Error("メニューが表示されていません");
    await page.mouse.click(box.x + box.width / 2, box.y + 2);
    await expect(menu(page, 0)).toBeVisible();
    expect(await focusedName(page)).toBe("(なし)");
  };

  test("メニューの余白を押してフォーカスが外れても、Escape で閉じられる", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await pressMenuPadding(page);
    await page.keyboard.press("Escape");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toBeFocused();
  });

  test("対照: フォーカスがどこにも無いときの Escape を見ないと、余白を押したあとに閉じられない", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      ESCAPE_SCOPE,
      "      return menu.contains(e.target) || menu._trigger.contains(e.target);\n"
    );
    await openSample(page, dropdown, { css, scripts: [script] });
    await countOuterEscapes(page);

    await pressMenuPadding(page);
    await page.keyboard.press("Escape");
    await expect.poll(() => outerEscapes(page)).toBe(1);
    await expect(menu(page, 0)).toBeVisible();
  });

  test("メニューを含む領域へフォーカスが移ったあとも、Escape はメニューを閉じて、外側の部品に渡さない", async ({ page }) => {
    await openSample(page, dropdown, { css, html: inRegion() });
    await countOuterEscapes(page);

    await openAndPressPadding(page, "region");
    await page.keyboard.press("Escape");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toBeFocused();
    expect(await outerEscapes(page)).toBe(0);
  });

  test("対照: Escape を、フォーカスがどこにも無いときしか見ないと、領域へ移ったあとの Escape が外側の部品に届く", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "      return e.target.contains(menu) || ",
      "      return e.target === document.body || "
    );
    await openSample(page, dropdown, { css, html: inRegion(), scripts: [script] });
    await countOuterEscapes(page);

    await openAndPressPadding(page, "region");
    await page.keyboard.press("Escape");
    await expect.poll(() => outerEscapes(page)).toBe(1);
    await expect(menu(page, 0)).toBeVisible();
  });

  /** メニューを開いて、外の何も無い場所を右クリックする。右クリックでは、click が起きない */
  const openAndRightClickOutside = async (page: Page): Promise<void> => {
    // ブラウザのメニューは出さない
    await page.evaluate(() => document.addEventListener("contextmenu", (event) => event.preventDefault()));
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await page.mouse.click(900, 600, { button: "right" });
  };

  test("メニューの外を右クリックすると閉じる", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css });

    await openAndRightClickOutside(page);
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: contextmenu を見ないと、右クリックのあともメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), "addEventListener('contextmenu'", "addEventListener('contextmenu-off'");
    await openSample(page, dropdown, { css, scripts: [script] });

    await openAndRightClickOutside(page);
    await expect(menu(page, 0)).toBeVisible();
  });

  /**
   * メニューを開いて、メニューを含む要素（<body> の、何も無い場所）を左ボタンで押し、まだ離さない。
   * スクロールバーの操作の代わり。スクロールバーを押しても、click は起きない。検査のブラウザには、スクロールバーが出ない
   */
  const openAndHoldOutside = async (page: Page): Promise<void> => {
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    await page.mouse.move(900, 600);
    await page.mouse.down();
  };

  test("左ボタンで押しただけでは閉じない（スクロールバーの操作で閉じないため）。離して、クリックになると閉じる", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css });

    await openAndHoldOutside(page);
    await expect(menu(page, 0)).toBeVisible();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "true");
    await page.mouse.up();
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: 外側を押した時点で閉じると、離す前に閉じる", async ({ page }) => {
    await openSample(page, dropdown, { css, scripts: [closingOnPress()] });

    await openAndHoldOutside(page);
    await expect(menu(page, 0)).toBeHidden();
    await page.mouse.up();
  });

  /**
   * 1 つ目の見本だけを、スクロールの端に置いた HTML。
   * ほかの見本も並べて、ページ全体がスクロールできる長さになると、隣のボタンのずれを、ブラウザがページのスクロールで打ち消す
   */
  const atEnd = (): string[] => [atScrollEnd(dropdown.html[0].code)];

  /** スクロールの端に置いたメニューを開いて、隣のボタンを 1 回クリックする。返り値は、ボタンに届いたクリックの回数 */
  const openAndClickNext = async (page: Page): Promise<number> => {
    await menuTrigger(page, 0).click();
    await expect(menu(page, 0)).toBeVisible();
    return clickNextButton(page);
  };

  test("スクロールの端でメニューを開いたあとも、隣のボタンは 1 回のクリックで動く。メニューは閉じる", async ({ page }) => {
    const errors = await openSample(page, dropdown, { html: atEnd() });

    expect(await openAndClickNext(page)).toBe(1);
    await expect(menu(page, 0)).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("対照: 外側を押した時点で閉じると、隣のボタンがずれて、1 回目のクリックが届かない", async ({ page }) => {
    await openSample(page, dropdown, { html: atEnd(), scripts: [closingOnPress()] });

    expect(await openAndClickNext(page)).toBe(0);
    await expect(menu(page, 0)).toBeHidden();
  });

  /** メニューを開いて、Escape で閉じる */
  const openAndEscape = async (page: Page): Promise<void> => {
    await countOuterEscapes(page);
    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu(page, 0)).toBeHidden();
  };

  test("メニューを閉じた Escape は、外側の部品に渡さない。閉じているときの Escape は渡す", async ({ page }) => {
    await openSample(page, dropdown, { css });

    await openAndEscape(page);
    expect(await outerEscapes(page)).toBe(0);

    await page.keyboard.press("Escape");
    await expect.poll(() => outerEscapes(page)).toBe(1);
  });

  test("対照: 伝わるのを止めないと、メニューを閉じた Escape が外側の部品にも届く", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(dropdown),
      "    e.preventDefault();\n    e.stopPropagation();\n    return;\n",
      "    e.preventDefault();\n    return;\n"
    );
    await openSample(page, dropdown, { css, scripts: [script] });

    await openAndEscape(page);
    expect(await outerEscapes(page)).toBe(1);
  });

  test("対照: キャプチャで受けないと、止めても外側の部品に届く", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), "\n}, true);\n", "\n});\n");
    await openSample(page, dropdown, { css, scripts: [script] });

    await openAndEscape(page);
    expect(await outerEscapes(page)).toBe(1);
  });

  /** 1 つ目のメニューの先頭に、入力欄（絞り込みなど）を置いた HTML */
  const withField = (): string[] =>
    withFirst(
      replaceOnce(
        dropdown.html[0].code,
        'duration-150 ease-out">\n',
        'duration-150 ease-out">\n    <input id="menu-field" aria-label="絞り込み">\n'
      )
    );

  /** メニューを開き、中の入力欄で、かな漢字変換を取り消す Escape を送る */
  const openAndCancelComposition = async (page: Page, mark: ComposingMark): Promise<void> => {
    await menuTrigger(page, 0).click();
    await page.locator("#menu-field").focus();
    await sendComposingEscape(page, mark);
  };

  test("メニューの中の入力欄で、かな漢字変換を取り消す Escape では閉じない。そのあとの Escape では閉じる", async ({ page }) => {
    await openSample(page, dropdown, { css, html: withField() });
    await countOuterEscapes(page);

    await openAndCancelComposition(page, COMPOSING);
    await expect(menu(page, 0)).toBeVisible();
    await sendComposingEscape(page, KEYCODE_229);
    await expect(menu(page, 0)).toBeVisible();
    // 処理しなかった Escape は、止めずに外側へ渡す
    expect(await outerEscapes(page)).toBe(2);

    await page.keyboard.press("Escape");
    await expect(menu(page, 0)).toBeHidden();
    await expect(menuTrigger(page, 0)).toBeFocused();
    expect(await outerEscapes(page)).toBe(2);
  });

  test("対照: isComposing を見ないと、変換を取り消す Escape でメニューが閉じる", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), COMPOSING_GUARD, " && e.keyCode !== 229");
    await openSample(page, dropdown, { css, html: withField(), scripts: [script] });

    await openAndCancelComposition(page, COMPOSING);
    await expect(menu(page, 0)).toBeHidden();
  });

  test("対照: keyCode の 229 を見ないと、変換を取り消す Escape でメニューが閉じる", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), COMPOSING_GUARD, " && !e.isComposing");
    await openSample(page, dropdown, { css, html: withField(), scripts: [script] });

    await openAndCancelComposition(page, KEYCODE_229);
    await expect(menu(page, 0)).toBeHidden();
  });

  /** 1 つ目の見本の 2 番目のアイテム（複製）を、選べない状態にした HTML */
  const secondDisabled = (): string[] =>
    withFirst(
      replaceOnce(dropdown.html[0].code, `onclick="alert('複製')"`, `aria-disabled="true" onclick="alert('複製')"`)
    );
  // 選べないアイテムを止める処理（mousedown と click の両方で動く）
  const DISABLED_GUARD = "    e.preventDefault();\n    e.stopPropagation();\n  }, true);\n";

  /** メニューを開いて、選べないアイテム（複製）の上を押す */
  const pressDisabledItem = async (page: Page): Promise<void> => {
    await menuTrigger(page, 0).click();
    await expect(items(page, 0).first()).toBeFocused();
    // Playwright の click() は、選べない要素が選べるようになるのを待ち続ける。座標で押す
    const box = await items(page, 0).nth(1).boundingBox();
    if (!box) throw new Error("アイテムが表示されていません");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  test("選べないアイテムは、押しても何も起きない", async ({ page }) => {
    const errors = await openSample(page, dropdown, { css, html: secondDisabled() });
    const dialogs = collectDialogs(page);

    await pressDisabledItem(page);
    // アイテムの処理は動かず、メニューは開いたまま。フォーカスも動かない
    await expect(menu(page, 0)).toBeVisible();
    await expect(items(page, 0).first()).toBeFocused();
    expect(dialogs).toEqual([]);

    // 矢印キーでは、選べないアイテムを飛ばす
    await page.keyboard.press("ArrowDown");
    await expect(items(page, 0).nth(2)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: 選べないアイテムのクリックを止めないと、アイテムの処理が動いて閉じる", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), DISABLED_GUARD, "    e.preventDefault();\n  }, true);\n");
    await openSample(page, dropdown, { css, html: secondDisabled(), scripts: [script] });
    const dialogs = collectDialogs(page);

    await pressDisabledItem(page);
    await expect(menu(page, 0)).toBeHidden();
    expect(dialogs).toEqual(["複製"]);
  });

  test("対照: 選べないアイテムの mousedown を止めないと、フォーカスがそのアイテムへ移る", async ({ page }) => {
    const script = replaceOnce(onlyScript(dropdown), DISABLED_GUARD, "    e.stopPropagation();\n  }, true);\n");
    await openSample(page, dropdown, { css, html: secondDisabled(), scripts: [script] });

    await pressDisabledItem(page);
    await expect(items(page, 0).nth(1)).toBeFocused();
    await expect(menu(page, 0)).toBeVisible();
  });

  /** フォームの中のメニューで「複製」を選ぶ。返り値は、フォームが送信されようとした回数 */
  const chooseInForm = async (page: Page): Promise<number> => {
    const submits = await countSubmits(page);
    const dialogs = collectDialogs(page);

    await menuTrigger(page, 0).click();
    await items(page, 0).nth(1).click();
    await expect(menu(page, 0)).toBeHidden();
    expect(dialogs).toEqual(["複製"]);
    return submits();
  };

  test("フォームの中に置いても、ボタンとアイテムはフォームを送信しない", async ({ page }) => {
    await openSample(page, dropdown, { css, html: withFirst(inForm(dropdown.html[0].code)) });

    expect(await chooseInForm(page)).toBe(0);
  });

  test('対照: アイテムの type="button" を外すと、選んだときにフォームが送信される', async ({ page }) => {
    const first = dropdown.html[0].code
      .split("\n")
      .map((line) => (line.includes("alert('複製')") ? replaceOnce(line, 'type="button" ', "") : line))
      .join("\n");
    expect(first).not.toBe(dropdown.html[0].code);
    await openSample(page, dropdown, { css, html: withFirst(inForm(first)) });

    expect(await chooseInForm(page)).toBe(1);
  });
});

test.describe("Tabs の見本（components/tabs.md）", () => {
  /** タブの状態。それぞれ、当てはまるタブの id を並べる */
  const state = (page: Page, tablistId: string) =>
    page.locator(`#${tablistId}`).evaluate((tablist) => {
      const idsOf = (matches: (tab: HTMLElement) => boolean): string[] =>
        [...tablist.querySelectorAll<HTMLElement>('[role="tab"]')].filter(matches).map((tab) => tab.id);
      return {
        focused: idsOf((tab) => tab === document.activeElement),
        selected: idsOf((tab) => tab.getAttribute("aria-selected") === "true"),
        tabStop: idsOf((tab) => tab.tabIndex === 0),
        panelShown: idsOf((tab) => {
          const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
          return panel !== null && panel.getClientRects().length > 0;
        }),
      };
    });
  const only = (id: string) => ({ focused: [id], selected: [id], tabStop: [id], panelShown: [id] });

  /** 選べないタブを 2 つ、id のタブの前に足す。契約の disabled の書き方（aria-disabled だけ）と、<button> の disabled */
  const addDisabledTabs = (page: Page, id: string): Promise<void> =>
    page.locator(`#${id}`).evaluate((tab) => {
      for (const name of ["aria-disabled", "disabled"]) {
        const off = tab.cloneNode(true) as HTMLElement;
        off.id = `off-${name}`;
        off.removeAttribute("aria-controls");
        off.setAttribute(name, "true");
        tab.before(off);
      }
    });

  for (const [kind, tablistId, ids] of [
    ["underline", "tablist-1", ["tab-1", "tab-2"]],
    ["bar", "bar-tablist-1", ["bar-tab-1", "bar-tab-2", "bar-tab-3"]],
  ] as const) {
    const first = ids[0];
    const last = ids[ids.length - 1];

    test(`${kind}: 押したタブに切り替わる`, async ({ page }) => {
      const errors = await openSample(page, tabsDoc);
      const looks = () =>
        page.evaluate((list) => list.map((id) => [...document.getElementById(id)!.classList].sort()), [first, last]);
      const [active, inactive] = await looks();

      await page.locator(`#${last}`).click();
      expect(await state(page, tablistId)).toEqual(only(last));
      // 選んだタブと選んでいないタブの class は、見本に書いてあるものと入れ替わる
      expect(await looks()).toEqual([inactive, active]);

      await page.locator(`#${first}`).click();
      expect(await state(page, tablistId)).toEqual(only(first));
      expect(await looks()).toEqual([active, inactive]);
      expect(errors).toEqual([]);
    });

    test(`${kind}: 選べないタブは、矢印キーで飛ばす`, async ({ page }) => {
      await openSample(page, tabsDoc);
      await addDisabledTabs(page, ids[1]);

      await page.locator(`#${first}`).focus();
      await page.keyboard.press("ArrowRight");
      expect(await state(page, tablistId)).toEqual(only(ids[1]));
      await page.keyboard.press("ArrowLeft");
      expect(await state(page, tablistId)).toEqual(only(first));
    });

    test(`${kind}: 矢印キー・Home・End でも、フォーカスとパネルが一緒に切り替わる`, async ({ page }) => {
      const errors = await openSample(page, tabsDoc);
      await page.locator(`#${first}`).focus();

      // 端まで進むと、反対の端へ回る
      const keys = [["ArrowRight", ids[1]], ["End", last], ["ArrowRight", first], ["ArrowLeft", last], ["Home", first]];
      for (const [key, id] of keys) {
        await page.keyboard.press(key);
        expect(await state(page, tablistId), key).toEqual(only(id));
      }
      expect(errors).toEqual([]);
    });
  }

  test("bar: 印は 1 つだけで、選んだタブの下の中央にある", async ({ page }) => {
    await openSample(page, tabsDoc);
    const bar = page.locator("#bar-tablist-1 [data-tab-bar]");

    await page.locator("#bar-tab-2").click();
    await expect(bar).toHaveCount(1);
    const place = await bar.evaluate((el) => {
      const tab = el.parentElement!;
      const [mark, box] = [el.getBoundingClientRect(), tab.getBoundingClientRect()];
      const offCenter = mark.left + mark.width / 2 - (box.left + box.width / 2);
      return [tab.id, mark.width, mark.height, Math.round(offCenter), Math.round(box.bottom - mark.bottom)];
    });
    expect(place).toEqual(["bar-tab-2", 56, 4, 0, 0]);
  });

  test("対照: aria-disabled を見ないと、選べないタブに移ってしまう", async ({ page }) => {
    const scripts = [replaceOnce(tabsDoc.blockScripts.join("\n"), ':not([aria-disabled="true"])', "")];
    await openSample(page, tabsDoc, { scripts });
    await addDisabledTabs(page, "tab-2");

    await page.locator("#tab-1").focus();
    await page.keyboard.press("ArrowRight");
    expect((await state(page, "tablist-1")).focused).toEqual(["off-aria-disabled"]);
  });

  test("対照: タブリストに onkeydown を付けないと、矢印キーで動かない", async ({ page }) => {
    const html = tabsDoc.html.map((block) => block.code.replace(' onkeydown="handleTabKeydown(event)"', ""));
    await openSample(page, tabsDoc, { html });

    await page.locator("#tab-1").focus();
    await page.keyboard.press("ArrowRight");
    expect(await state(page, "tablist-1")).toEqual(only("tab-1"));
  });
});

test.describe("Date Picker の見本（components/datepicker.md）", () => {
  const trigger = (page: Page): Locator => page.locator("#dp-trigger");
  const popup = (page: Page): Locator => page.locator("#dp-popup");

  // 見本の JavaScript は、HTML のコードブロックの中の <script> に書かれている
  const KEYDOWN = "addEventListener('keydown'";
  /** キー操作の処理があるコードブロックを edit で書き換えた、見本の HTML */
  const htmlWithScript = (edit: (code: string) => string): string[] => {
    const hits = datepicker.html.filter((block) => block.code.includes(KEYDOWN));
    if (hits.length !== 1) throw new Error(`キー操作の処理があるコードブロックが ${hits.length} 個あります（1 個のはず）`);
    return datepicker.html.map((block) => (block === hits[0] ? edit(block.code) : block.code));
  };

  /** カレンダーを開く。開いてから少しして、フォーカスが日付に移る。移るまで待つ */
  const openCalendar = async (page: Page): Promise<void> => {
    await trigger(page).click();
    await expect(popup(page)).toBeVisible();
    await expect(popup(page).locator(":focus")).toHaveCount(1);
  };

  /** カレンダーを開いて、Escape で閉じる */
  const openAndEscape = async (page: Page): Promise<void> => {
    await countOuterEscapes(page);
    await openCalendar(page);
    await page.keyboard.press("Escape");
    await expect(popup(page)).toBeHidden();
  };

  test("カレンダーを閉じた Escape は、外側の部品に渡さない。閉じているときの Escape は渡す", async ({ page }) => {
    const errors = await openSample(page, datepicker);

    await openAndEscape(page);
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
    await expect(trigger(page)).toBeFocused();
    expect(await outerEscapes(page)).toBe(0);

    await page.keyboard.press("Escape");
    await expect.poll(() => outerEscapes(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test("対照: 伝わるのを止めないと、カレンダーを閉じた Escape が外側の部品にも届く", async ({ page }) => {
    const html = htmlWithScript((code) => replaceOnce(code, "        e.stopPropagation();\n", ""));
    await openSample(page, datepicker, { html });

    await openAndEscape(page);
    expect(await outerEscapes(page)).toBe(1);
  });

  test("対照: キャプチャで受けないと、止めても外側の部品に届く", async ({ page }) => {
    const html = htmlWithScript((code) =>
      replaceOnce(code, "    }\n  }, true);\n", "    }\n  });\n")
    );
    await openSample(page, datepicker, { html });

    await openAndEscape(page);
    expect(await outerEscapes(page)).toBe(1);
  });

  /** カレンダーを開いて、かな漢字変換を取り消す Escape を送る */
  const openAndCancelComposition = async (page: Page, mark: ComposingMark): Promise<void> => {
    await openCalendar(page);
    await sendComposingEscape(page, mark);
  };

  test("かな漢字変換を取り消す Escape では、カレンダーを閉じない", async ({ page }) => {
    await openSample(page, datepicker);
    await countOuterEscapes(page);

    await openAndCancelComposition(page, COMPOSING);
    await expect(popup(page)).toBeVisible();
    await sendComposingEscape(page, KEYCODE_229);
    await expect(popup(page)).toBeVisible();
    // 処理しなかった Escape は、止めずに外側へ渡す
    expect(await outerEscapes(page)).toBe(2);
  });

  test("対照: isComposing を見ないと、変換を取り消す Escape でカレンダーが閉じる", async ({ page }) => {
    const html = htmlWithScript((code) => replaceOnce(code, COMPOSING_GUARD, " && e.keyCode !== 229"));
    await openSample(page, datepicker, { html });

    await openAndCancelComposition(page, COMPOSING);
    await expect(popup(page)).toBeHidden();
  });

  test("対照: keyCode の 229 を見ないと、変換を取り消す Escape でカレンダーが閉じる", async ({ page }) => {
    const html = htmlWithScript((code) => replaceOnce(code, COMPOSING_GUARD, " && !e.isComposing"));
    await openSample(page, datepicker, { html });

    await openAndCancelComposition(page, KEYCODE_229);
    await expect(popup(page)).toBeHidden();
  });

  // カレンダーの前と後ろに置く、フォーカスの移り先
  const BEFORE = '<button type="button" id="before">前の部品</button>';
  const AFTER = '<button type="button" id="after">次の部品</button>';
  /** カレンダーの最後にある「今日」のボタン */
  const todayButton = (page: Page): Locator => popup(page).getByRole("button", { name: "今日" });

  test("Tab と Shift+Tab でカレンダーの外へ出ると閉じる。中で移っている間は、開いたまま", async ({ page }) => {
    const html = [...datepicker.html.map((block) => block.code), AFTER];
    const errors = await openSample(page, datepicker, { html, before: BEFORE });

    // Trigger から、Tab でカレンダーの中へ
    await openCalendar(page);
    await trigger(page).focus();
    await page.keyboard.press("Tab");
    await expect(popup(page).locator(":focus")).toHaveCount(1);
    await afterTimers(page);
    await expect(popup(page)).toBeVisible();

    // カレンダーの最後のボタン（今日）から、Tab で次の部品へ
    await todayButton(page).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator("#after")).toBeFocused();
    await expect(popup(page)).toBeHidden();
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");

    // Trigger から、Shift+Tab で前の部品へ
    await openCalendar(page);
    await trigger(page).focus();
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator("#before")).toBeFocused();
    await expect(popup(page)).toBeHidden();
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: Tab のあとに確かめないと、外へ出てもカレンダーが開いたまま残る", async ({ page }) => {
    const html = [
      ...htmlWithScript((code) => replaceOnce(code, "if (e.key === 'Tab') {", "if (e.key === 'Tab-off') {")),
      AFTER,
    ];
    await openSample(page, datepicker, { html });

    await openCalendar(page);
    await todayButton(page).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator("#after")).toBeFocused();
    await afterTimers(page);
    await expect(popup(page)).toBeVisible();
  });

  /** 部品のコードブロックを、フォーカスを受けられる領域（スクロールする本文などの代わり）で包んだ HTML。edit で、<script> を書き換える */
  const inRegion = (edit: (code: string) => string = (code) => code): string[] =>
    datepicker.html.map((block) =>
      block.code.includes(KEYDOWN) ? edit(block.code) : `<div id="region" tabindex="0">\n${block.code}\n</div>`
    );

  /** カレンダーを開いて、Trigger から Shift+Tab で、カレンダーを含む領域へ戻る */
  const openAndTabBackToRegion = async (page: Page): Promise<void> => {
    await openCalendar(page);
    await trigger(page).focus();
    await page.keyboard.press("Shift+Tab");
    expect(await focusedName(page)).toBe("region");
    await afterTimers(page);
  };

  test("Shift+Tab で、カレンダーを含む領域（スクロールする本文など）へ戻ったときも閉じる", async ({ page }) => {
    const errors = await openSample(page, datepicker, { html: inRegion() });

    await openAndTabBackToRegion(page);
    await expect(popup(page)).toBeHidden();
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: カレンダーを含む領域を、カレンダーの中と同じに扱うと、Shift+Tab で戻ったあとも開いたまま残る", async ({ page }) => {
    const html = inRegion((code) =>
      replaceOnce(
        code,
        "!wrapper.contains(document.activeElement)",
        "!wrapper.contains(document.activeElement) && !document.activeElement.contains(wrapper)"
      )
    );
    await openSample(page, datepicker, { html });

    await openAndTabBackToRegion(page);
    await expect(popup(page)).toBeVisible();
  });

  // 対照で足す処理。フォーカスがカレンダーの外へ移った時点で閉じる
  const CLOSE_ON_FOCUS = [
    "<script>",
    "document.addEventListener('focusin', function(e) {",
    "  if (document.getElementById('dp-wrapper').contains(e.target)) return;",
    "  document.getElementById('dp-popup').classList.add('hidden');",
    "});",
    "</script>",
  ].join("\n");

  /** カレンダーを開いて、年月の表示（日付もボタンも無い場所）を押す。フォーカスは、カレンダーを含む領域へ移る */
  const openAndPressMonthLabel = async (page: Page): Promise<void> => {
    await openCalendar(page);
    await page.locator("#dp-month-label").click();
    expect(await focusedName(page)).toBe("region");
  };

  test("カレンダーの中の、日付もボタンも無い場所を押して、フォーカスがカレンダーを含む領域へ移っても、閉じない", async ({ page }) => {
    const errors = await openSample(page, datepicker, { html: inRegion() });

    await openAndPressMonthLabel(page);
    await expect(popup(page)).toBeVisible();
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "true");
    // そのあとの Escape も、そのまま効く
    await page.keyboard.press("Escape");
    await expect(popup(page)).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: フォーカスが外へ移った時点で閉じると、カレンダーの中を押しただけで閉じる", async ({ page }) => {
    await openSample(page, datepicker, { html: [...inRegion(), CLOSE_ON_FOCUS] });

    await openAndPressMonthLabel(page);
    await expect(popup(page)).toBeHidden();
  });

  /** 部品のコードブロックを、スクロールの端に置いた HTML */
  const atEnd = (): string[] =>
    datepicker.html.map((block) => (block.code.includes(KEYDOWN) ? block.code : atScrollEnd(block.code)));

  test("スクロールの端でカレンダーを開いたあとも、隣のボタンは 1 回のクリックで動く。カレンダーは閉じる", async ({ page }) => {
    const errors = await openSample(page, datepicker, { html: atEnd() });

    await openCalendar(page);
    expect(await clickNextButton(page)).toBe(1);
    await expect(popup(page)).toBeHidden();
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
    expect(errors).toEqual([]);
  });

  test("対照: フォーカスが外へ移った時点で閉じると、隣のボタンがずれて、1 回目のクリックが届かない", async ({ page }) => {
    await openSample(page, datepicker, { html: [...atEnd(), CLOSE_ON_FOCUS] });

    await openCalendar(page);
    expect(await clickNextButton(page)).toBe(0);
    await expect(popup(page)).toBeHidden();
  });

  /** today を今日にしてカレンダーを開く。フォーカスは今日に移る */
  const openOn = async (page: Page, today: string, html?: string[]): Promise<string[]> => {
    await page.clock.setFixedTime(new Date(`${today}T10:00:00`));
    const errors = await openSample(page, datepicker, { html });
    await openCalendar(page);
    return errors;
  };
  /** フォーカスのある日付。表示中の年月と、日 */
  const focusedDate = (page: Page): Promise<string> =>
    page.evaluate(() => {
      const day = document.activeElement?.closest('#dp-grid [role="gridcell"]')?.textContent ?? "(日付の外)";
      return `${document.getElementById("dp-month-label")?.textContent} ${day}日`;
    });
  /** Tab で止まる日付 */
  const tabStop = (page: Page): Locator => popup(page).locator('[role="gridcell"][tabindex="0"]');

  /** [今日, 押すキー, 移る先] */
  const moves: Array<[string, string, string]> = [
    ["2027-01-15", "ArrowRight", "2027年 1月 16日"],
    ["2027-01-31", "ArrowRight", "2027年 2月 1日"],
    ["2027-01-31", "ArrowDown", "2027年 2月 7日"],
    ["2027-03-01", "ArrowLeft", "2027年 2月 28日"],
    ["2027-01-01", "ArrowUp", "2026年 12月 25日"],
    ["2027-01-15", "PageUp", "2026年 12月 15日"],
    // 2 月に 31 日は無いので、末日になる
    ["2027-01-31", "PageDown", "2027年 2月 28日"],
  ];
  for (const [today, key, to] of moves) {
    test(`キーボード: ${today} で ${key} を押すと、${to}に移る`, async ({ page }) => {
      const errors = await openOn(page, today);

      await page.keyboard.press(key);
      expect(await focusedDate(page)).toBe(to);
      await expect(tabStop(page)).toHaveCount(1);
      await expect(tabStop(page)).toBeFocused();
      expect(errors).toEqual([]);
    });
  }

  test("対照: 移った月に同じ日があるかを見ないと、1 月 31 日からの PageDown が 3 月へ飛ぶ", async ({ page }) => {
    const html = htmlWithScript((code) => replaceOnce(code, "Math.min(day, lastDay)", "day"));
    await openOn(page, "2027-01-31", html);

    await page.keyboard.press("PageDown");
    expect(await focusedDate(page)).toBe("2027年 3月 3日");
  });

  test("日付を選ぶと閉じて、ボタンにフォーカスが戻る。今日を選んでも、今日の印は残る", async ({ page }) => {
    const errors = await openOn(page, "2027-01-15");

    await page.keyboard.press("Enter");
    await expect(popup(page)).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    await expect(page.locator("#dp-value")).toHaveValue("2027-01-15");

    // 開き直すと、選んだ日付から始まる
    await openCalendar(page);
    await expect(tabStop(page)).toBeFocused();
    await expect(tabStop(page)).toHaveAttribute("aria-selected", "true");
    await expect(tabStop(page)).toHaveAttribute("aria-current", "date");
    await expect(tabStop(page)).toHaveClass(/(^| )ring-primary-300( |$)/);
    expect(errors).toEqual([]);
  });

  /** 今日（1 月 15 日）とは別の月の、2 月 15 日を選ぶ。次に開いて別の月を見て、閉じる。返り値は、もう一度開いたときの日付 */
  const reopenAfterBrowsing = async (page: Page, html?: string[]): Promise<string> => {
    await openOn(page, "2027-01-15", html);
    await page.keyboard.press("PageDown");
    await page.keyboard.press("Enter");
    await expect(page.locator("#dp-value")).toHaveValue("2027-02-15");

    await openCalendar(page);
    await page.keyboard.press("PageDown");
    await page.keyboard.press("Escape");
    await openCalendar(page);
    return focusedDate(page);
  };

  test("選んだあとに別の月を見て閉じても、開き直すと、選んだ日付から始まる", async ({ page }) => {
    expect(await reopenAfterBrowsing(page)).toBe("2027年 2月 15日");
  });

  test("対照: 選んだ日付を見ないと、開き直したときに、今日から始まってしまう", async ({ page }) => {
    const html = htmlWithScript((code) => replaceOnce(code, "selectedDate || new Date()", "new Date()"));
    expect(await reopenAfterBrowsing(page, html)).toBe("2027年 1月 15日");
  });

  test("ページを開いたまま日付が変わると、次に開いたときに、今日の印が新しい日に付く", async ({ page }) => {
    await openOn(page, "2027-01-31");
    await page.keyboard.press("Escape");

    await page.clock.setFixedTime(new Date("2027-02-01T10:00:00"));
    await openCalendar(page);
    expect(await focusedDate(page)).toBe("2027年 2月 1日");
    await expect(tabStop(page)).toHaveAttribute("aria-current", "date");
  });

  /** フォームの中のカレンダーで、日付を Enter とクリックで 1 回ずつ選ぶ。返り値は、フォームが送信されようとした回数 */
  const chooseInForm = async (page: Page, [first, ...rest]: string[]): Promise<number> => {
    await openOn(page, "2027-01-15", [inForm(first), ...rest]);
    const submits = await countSubmits(page);

    await page.keyboard.press("Enter");
    await expect(page.locator("#dp-value")).toHaveValue("2027-01-15");
    await openCalendar(page);
    await popup(page).getByRole("gridcell", { name: "20", exact: true }).click();
    await expect(page.locator("#dp-value")).toHaveValue("2027-01-20");
    return submits();
  };

  test("フォームの中に置いても、日付を選んだだけでは送信しない", async ({ page }) => {
    expect(await chooseInForm(page, htmlWithScript((code) => code))).toBe(0);
  });

  test('対照: 日付のボタンに type="button" を付けないと、選ぶたびにフォームが送信される', async ({ page }) => {
    const html = htmlWithScript((code) => replaceOnce(code, "      cell.setAttribute('type', 'button');\n", ""));
    expect(await chooseInForm(page, html)).toBe(2);
  });

  test("対照: 選んだあとにフォーカスを戻さないと、フォーカスがどこにも無くなる", async ({ page }) => {
    const html = htmlWithScript((code) =>
      replaceOnce(code, "    document.getElementById('dp-trigger').focus();\n  };\n", "  };\n")
    );
    await openOn(page, "2027-01-15", html);

    await page.keyboard.press("Enter");
    await expect(popup(page)).toBeHidden();
    await expect.poll(() => focusedName(page)).toBe("(なし)");
  });
});
