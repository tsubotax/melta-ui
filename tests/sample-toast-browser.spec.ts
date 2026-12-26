/**
 * Toast の見本（components/toast.md）を、実ブラウザで読み込んで操作する検査。
 *
 * 見本に書かれたままの HTML・JavaScript を 1 枚のページにして開き、マウスとキーボードで操作する。
 * ページの組み立ては tests/support/sample-page.ts が行う。
 *
 * 見ていること:
 * - 表示: ボタンから出る。メッセージを HTML として解釈しない。右からスライドして出る
 * - 自動消去: Success と Info は時間がたつと消え、Error と Warning は残る。
 *   ホバー中とフォーカス中は止まり、離れると残りの時間から再開する
 * - スタック: 6 つ目を出すと、いちばん古いものが消える。消える途中のものは、上限に数えない
 * - 閉じる: × と Escape。消える途中のトーストには Tab で入らない。処理した Escape を外側の部品に渡さない
 * - レイアウト: 長い文字列を折り返す。狭い画面では、左右に 16px を空けて収まる
 * - Date Picker と同じページ: カレンダーから Tab でトーストへ移ると、カレンダーが閉じる。
 *   トーストの中で押した Escape は、トーストだけを閉じる
 *
 * 「対照」と付いた検査は、守りを 1 つ外すと不具合が実際に起きることを確かめる。
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readDocSample, replaceOnce } from "./support/doc-samples.js";
import {
  WAIT_ALWAYS,
  WAIT_LINE,
  afterTimers,
  combineSamples,
  countOuterEscapes,
  focusedName,
  onlyScript,
  openSample,
  outerEscapes,
  transitions,
  type OpenOptions,
} from "./support/sample-page.js";

const toastDoc = readDocSample("components/toast.md");

/** 見本の JavaScript と、この検査が、ページのグローバルに置くもの */
interface ToastPage {
  TOAST_DURATION: number;
  showToast(templateId: string, message?: string): HTMLElement;
  closeToast(el: Element): void;
  __toastLog: ToastLog;
  __transitions: string[];
}

/** [できごとの名前, 時刻（ms）] の並び */
type ToastLog = Array<[string, number]>;

test.describe("Toast の見本（components/toast.md）", () => {
  // translate-x-full・opacity-0・ease-in は JavaScript が付け外しするので、HTML の class 属性からは拾えない
  const classes = ["translate-x-full", "opacity-0", "ease-in"];

  const box = (page: Page): Locator => page.locator("#toast-container");
  const toasts = (page: Page): Locator => page.locator("#toast-container > *");
  const closeButton = (toast: Locator): Locator => toast.locator('button[aria-label="閉じる"]');
  const showButton = (page: Page, label: string): Locator => page.getByRole("button", { name: label, exact: true });

  /** ボタンを押さずに、showToast を呼んで出す */
  const show = (page: Page, templateId: string, message?: string): Promise<void> =>
    page.evaluate(
      ({ id, text }) => {
        (window as unknown as ToastPage).showToast(id, text);
      },
      { id: templateId, text: message }
    );

  /** 自動で消えるまでの時間を変える。待ち時間を短くするか、検査の間に消えないようにするため */
  const setDuration = (page: Page, ms: number): Promise<void> =>
    page.evaluate((duration) => {
      (window as unknown as ToastPage).TOAST_DURATION = duration;
    }, ms);

  /** marker を含むコードブロック（1 つのはず）だけを edit で書き換えた、見本の HTML */
  const htmlWith = (marker: string, edit: (code: string) => string): string[] => {
    const blocks = toastDoc.html.map((block) => block.code);
    const hits = blocks.filter((code) => code.includes(marker));
    if (hits.length !== 1) throw new Error(`「${marker}」を含むコードブロックが ${hits.length} 個あります（1 個のはず）`);
    return blocks.map((code) => (code === hits[0] ? edit(code) : code));
  };
  const ERROR_TEMPLATE = '<template id="toast-error">';

  test("最初は何も出ていない。ボタンを押すと、コンテナの中に出る", async ({ page }) => {
    const errors = await openSample(page, toastDoc, { classes });
    // この検査の間に、自動で消えないようにする
    await setDuration(page, 600_000);

    // コンテナは最初からページにあり、空。<template> の中身は表示されない
    await expect(box(page)).toHaveAttribute("role", "region");
    await expect(box(page)).toHaveAttribute("aria-label", "通知");
    await expect(box(page)).toHaveAttribute("aria-live", "polite");
    await expect(toasts(page)).toHaveCount(0);
    await expect(page.locator('[role="status"], [role="alert"]')).toHaveCount(0);

    await showButton(page, "Success を表示").click();
    await expect(toasts(page)).toHaveCount(1);
    await expect(toasts(page).nth(0)).toBeVisible();
    await expect(toasts(page).nth(0)).toHaveAttribute("role", "status");
    await expect(toasts(page).nth(0).locator("p")).toHaveText("保存しました");

    await showButton(page, "Error を表示").click();
    await expect(toasts(page)).toHaveCount(2);
    await expect(toasts(page).nth(1)).toHaveAttribute("role", "alert");

    // メッセージを差し替えて出す。<template> は書き換えないので、次に出すトーストは元の文のまま
    await showButton(page, "メッセージを差し替えて表示").click();
    await expect(toasts(page).nth(2).locator("p")).toHaveText("プロフィールを更新しました");
    await showButton(page, "Success を表示").click();
    await expect(toasts(page).nth(3).locator("p")).toHaveText("保存しました");
    expect(errors).toEqual([]);
  });

  const MARKUP = '<b id="injected">太字</b>';

  test("差し替えるメッセージを、HTML として解釈しない", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    await show(page, "toast-error", MARKUP);
    await expect(toasts(page).locator("p").first()).toHaveText(MARKUP);
    await expect(page.locator("#injected")).toHaveCount(0);
  });

  test("対照: innerHTML で入れると、メッセージの中のタグが要素になる", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), ".textContent = message;", ".innerHTML = message;");
    await openSample(page, toastDoc, { classes, scripts: [script] });

    await show(page, "toast-error", MARKUP);
    await expect(page.locator("#injected")).toHaveCount(1);
  });

  /** これから出すトーストで始まる transition の対象プロパティを、window.__transitions に記録する */
  const recordToastTransitions = (page: Page): Promise<void> =>
    page.evaluate(() => {
      const runs: string[] = [];
      (window as unknown as ToastPage).__transitions = runs;
      const container = document.getElementById("toast-container") as HTMLElement;
      container.addEventListener("transitionrun", (event) => {
        if ((event.target as Element).parentElement === container) runs.push(event.propertyName);
      });
    });

  /**
   * トーストを出した直後の左端が、コンテナの右端からどれだけ離れているか（px）。
   * 0 なら、コンテナの右の外から出ている。コンテナの幅（384px）だけ負なら、最初から元の位置にある
   */
  const startOffset = (page: Page): Promise<number> =>
    page.evaluate(() => {
      const toast = (window as unknown as ToastPage).showToast("toast-error");
      const container = toast.parentElement as Element;
      return toast.getBoundingClientRect().left - container.getBoundingClientRect().right;
    });

  test("動きを減らす設定でなければ、右の外からスライドして、フェードしながら出る", async ({ page }) => {
    await openSample(page, toastDoc, { classes, reducedMotion: false });
    await recordToastTransitions(page);

    expect(await startOffset(page)).toBeGreaterThanOrEqual(-1);
    await expect.poll(() => transitions(page)).toEqual(expect.arrayContaining(["translate", "opacity"]));
    // 動きが終わると、コンテナの中の元の位置で、見えている
    await expect(toasts(page)).toHaveCSS("opacity", "1");
    await expect(toasts(page)).toHaveCSS("translate", "none");
  });

  test("対照: 起点の位置を反映させないと、動かずに最初から元の位置に出る", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), "  toast.offsetWidth; // 起点の位置を反映させる\n", "");
    await openSample(page, toastDoc, { classes, reducedMotion: false, scripts: [script] });
    await recordToastTransitions(page);

    expect(await startOffset(page)).toBeLessThan(-300);
    await page.waitForTimeout(500);
    expect(await transitions(page)).toEqual([]);
  });

  test("動きを減らす設定では、動かさずに出す", async ({ page }) => {
    await openSample(page, toastDoc, { classes });
    await recordToastTransitions(page);

    expect(await startOffset(page)).toBeLessThan(-300);
    await page.waitForTimeout(500);
    expect(await transitions(page)).toEqual([]);
  });

  test("対照: motion-reduce:transition-none を外すと、動きを減らす設定でもスライドする", async ({ page }) => {
    const html = htmlWith(ERROR_TEMPLATE, (code) => replaceOnce(code, " motion-reduce:transition-none", ""));
    await openSample(page, toastDoc, { classes, html });

    expect(await startOffset(page)).toBeGreaterThanOrEqual(-1);
  });

  test("Success と Info は時間がたつと消え、Error と Warning は残る", async ({ page }) => {
    await openSample(page, toastDoc, { classes });
    // 消えるまでの時間は 5 秒。待ち時間を短くするため、ここから先は縮めて確かめる
    expect(await page.evaluate(() => (window as unknown as ToastPage).TOAST_DURATION)).toBe(5000);

    const statusCount = await page.evaluate(() => {
      const w = window as unknown as ToastPage;
      w.TOAST_DURATION = 500;
      for (const id of ["toast-error", "toast-warning", "toast-success", "toast-info"]) w.showToast(id);
      return document.querySelectorAll('#toast-container > [role="status"]').length;
    });
    expect(statusCount).toBe(2);

    await expect(page.locator('#toast-container > [role="status"]')).toHaveCount(0);
    // Error と Warning は、そのあとも残る
    await page.waitForTimeout(500);
    await expect(page.locator('#toast-container > [role="alert"]')).toHaveCount(2);
  });

  test("対照: 種類を見ずにタイマーを掛けると、Error と Warning も消える", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), "  if (toast.getAttribute('role') === 'status') {\n", "  if (true) {\n");
    await openSample(page, toastDoc, { classes, scripts: [script] });
    await setDuration(page, 500);

    await show(page, "toast-error");
    await show(page, "toast-warning");
    await expect(toasts(page)).toHaveCount(0);
  });

  /**
   * 自動で消えるまでの時間を ms にして、トーストを出す。
   * 出た時刻・マウスとフォーカスの出入り・消えた時刻を、ページの中で window.__toastLog に記録する。
   * 時間を、テストとの通信に左右されずに測るため。
   */
  const showRecorded = (page: Page, templateId: string, ms: number): Promise<void> =>
    page.evaluate(
      ({ id, duration }) => {
        const w = window as unknown as ToastPage;
        w.TOAST_DURATION = duration;
        const log: ToastLog = [];
        w.__toastLog = log;
        const mark = (name: string): void => {
          log.push([name, performance.now()]);
        };
        const toast = w.showToast(id);
        mark("shown");
        for (const type of ["mouseenter", "mouseleave", "focusin", "focusout"]) {
          toast.addEventListener(type, () => mark(type));
        }
        new MutationObserver(() => {
          if (!toast.isConnected && log[log.length - 1][0] !== "removed") mark("removed");
        }).observe(toast.parentElement as Element, { childList: true });
      },
      { id: templateId, duration: ms }
    );

  const toastLog = (page: Page): Promise<ToastLog> =>
    page.evaluate(() => (window as unknown as ToastPage).__toastLog);
  /** 記録の中の、name の最初の時刻。無ければ NaN */
  const firstAt = (log: ToastLog, name: string): number => log.find(([n]) => n === name)?.[1] ?? NaN;
  /** 記録の中の、name の最後の時刻。無ければ NaN */
  const lastAt = (log: ToastLog, name: string): number => firstAt([...log].reverse(), name);

  test("消えるのは、決めた時間がたってから", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    await showRecorded(page, "toast-success", 800);
    await expect(toasts(page)).toHaveCount(0);
    const log = await toastLog(page);
    const elapsed = lastAt(log, "removed") - firstAt(log, "shown");
    expect(elapsed).toBeGreaterThanOrEqual(700);
    expect(elapsed).toBeLessThan(2800);
  });

  const HOVER_DURATION = 2000;

  /**
   * 2 秒で消えるトーストに、1 秒たってからマウスを載せ、元の期限を過ぎてから外して、消えるまで待つ。
   * - thereWhileHovered: 載せたまま元の期限を過ぎたとき、まだページにあったか
   * - remaining: 載せるまでに使った時間を、2 秒から引いた残り（ms）
   * - afterLeave: 外してから消えるまでの時間（ms）
   */
  const hoverPastDeadline = async (
    page: Page
  ): Promise<{ thereWhileHovered: boolean; remaining: number; afterLeave: number }> => {
    await showRecorded(page, "toast-success", HOVER_DURATION);
    await page.waitForTimeout(1000);
    await toasts(page).hover();
    await page.waitForTimeout(1500);
    const thereWhileHovered = (await toasts(page).count()) === 1;
    await page.mouse.move(300, 500);
    await expect(toasts(page)).toHaveCount(0);

    const log = await toastLog(page);
    return {
      thereWhileHovered,
      remaining: HOVER_DURATION - (firstAt(log, "mouseenter") - firstAt(log, "shown")),
      afterLeave: lastAt(log, "removed") - lastAt(log, "mouseleave"),
    };
  };

  test("マウスを載せている間は止まり、外すと残りの時間から再開する", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    const result = await hoverPastDeadline(page);

    expect(result.thereWhileHovered).toBe(true);
    // 外してから消えるまでは、残りの時間（約 1 秒）。2 秒を数え直さない
    expect(result.afterLeave).toBeGreaterThanOrEqual(result.remaining - 100);
    expect(result.afterLeave).toBeLessThan(result.remaining + 600);
  });

  test("対照: マウスが載ったことを見ないと、載せている間に消える", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(toastDoc),
      "    toast.addEventListener('mouseenter', function() { hovered = true; updateTimer(); });\n",
      ""
    );
    await openSample(page, toastDoc, { classes, scripts: [script] });

    const result = await hoverPastDeadline(page);

    expect(result.thereWhileHovered).toBe(false);
  });

  test("対照: 使った時間を引かないと、外したあとに 2 秒を数え直す", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), "        remaining -= Date.now() - startedAt;\n", "");
    await openSample(page, toastDoc, { classes, scripts: [script] });

    const result = await hoverPastDeadline(page);

    expect(result.thereWhileHovered).toBe(true);
    expect(result.afterLeave).toBeGreaterThanOrEqual(HOVER_DURATION - 100);
  });

  // フォーカスの検査で、自動で消えるまでの時間。ホバーの検査と同じ 2 秒にして、フォーカスを入れるまでに 1 秒の余裕をとる
  const FOCUS_DURATION = 2000;

  test("フォーカスがある間も止まる。外へ移すと、残りの時間から再開する", async ({ page }) => {
    await openSample(page, toastDoc, { classes });
    await showRecorded(page, "toast-undo", FOCUS_DURATION);
    const toast = toasts(page);

    // 1 秒たってから「元に戻す」にフォーカスを入れる
    await page.waitForTimeout(1000);
    await toast.getByRole("button", { name: "元に戻す" }).focus();
    // フォーカスがある間は、マウスが通り過ぎても止まったまま。元の期限（2 秒）を過ぎても消えない
    await toast.hover();
    await page.mouse.move(300, 500);
    await page.waitForTimeout(1500);
    await expect(toast).toHaveCount(1);
    // トーストの中でフォーカスを移しても、止まったまま。残りの時間（約 1 秒）を過ぎても消えない
    await page.keyboard.press("Tab");
    await expect(closeButton(toast)).toBeFocused();
    await page.waitForTimeout(1500);
    await expect(toast).toHaveCount(1);

    // フォーカスを外へ移すと、残りの時間（約 1 秒）で消える。2 秒を数え直さない
    await showButton(page, "Success を表示").focus();
    await expect(toast).toHaveCount(0);
    const log = await toastLog(page);
    const remaining = FOCUS_DURATION - (firstAt(log, "focusin") - firstAt(log, "shown"));
    const afterLeave = lastAt(log, "removed") - lastAt(log, "focusout");
    expect(afterLeave).toBeGreaterThanOrEqual(remaining - 100);
    expect(afterLeave).toBeLessThan(remaining + 600);
  });

  test("対照: フォーカスが入ったことを見ないと、フォーカスがある間に消える", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(toastDoc),
      "    toast.addEventListener('focusin', function() { focused = true; updateTimer(); });\n",
      ""
    );
    await openSample(page, toastDoc, { classes, scripts: [script] });
    await showRecorded(page, "toast-undo", FOCUS_DURATION);

    await page.waitForTimeout(1000);
    await toasts(page).getByRole("button", { name: "元に戻す" }).focus();
    await expect(toasts(page)).toHaveCount(0, { timeout: 2500 });
  });

  test("対照: フォーカスが外れたときに数え直すと、残りの時間ではなく 2 秒待つ", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(toastDoc),
      "    toast.addEventListener('focusout', function() { focused = false; updateTimer(); });\n",
      "    toast.addEventListener('focusout', function() { focused = false; remaining = TOAST_DURATION; updateTimer(); });\n"
    );
    await openSample(page, toastDoc, { classes, scripts: [script] });
    await showRecorded(page, "toast-undo", FOCUS_DURATION);
    const toast = toasts(page);

    await page.waitForTimeout(1000);
    await toast.getByRole("button", { name: "元に戻す" }).focus();
    await showButton(page, "Success を表示").focus();
    await expect(toast).toHaveCount(0);
    const log = await toastLog(page);
    expect(lastAt(log, "removed") - lastAt(log, "focusout")).toBeGreaterThanOrEqual(FOCUS_DURATION - 100);
  });

  /** 表示中のトーストのメッセージ（それぞれの最初の <p>） */
  const messages = (page: Page): Locator => toasts(page).locator("p:first-of-type");

  test("6 つ目を出すと、いちばん古いものが消えて 5 つになる", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    for (let i = 1; i <= 6; i++) await show(page, "toast-error", `エラー ${i}`);
    await expect(messages(page)).toHaveText(["エラー 2", "エラー 3", "エラー 4", "エラー 5", "エラー 6"]);
  });

  test("対照: 上限を見ないと、6 つ並ぶ", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(toastDoc),
      "  while (shown.length >= TOAST_MAX) removeToast(shown.shift());\n",
      ""
    );
    await openSample(page, toastDoc, { classes, scripts: [script] });

    for (let i = 1; i <= 6; i++) await show(page, "toast-error", `エラー ${i}`);
    await expect(messages(page)).toHaveCount(6);
  });

  /** 5 つ出し、5 つ目を閉じ始めたところで、6 つ目を出す。返り値は、その時点でページにあるトーストのメッセージ */
  const sixthWhileFifthCloses = (page: Page): Promise<string[]> =>
    page.evaluate(() => {
      const w = window as unknown as ToastPage;
      for (let i = 1; i <= 5; i++) w.showToast("toast-error", `エラー ${i}`);
      w.closeToast(document.querySelector("#toast-container > :nth-child(5)") as Element);
      w.showToast("toast-error", "エラー 6");
      return Array.from(document.querySelectorAll("#toast-container > * p:first-of-type"), (p) => p.textContent ?? "");
    });

  test("消える途中のトーストは、上限に数えない。古いトーストを余分に消さない", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    // 6 つ目を出した時点では、消える途中の 5 つ目も、まだページにある
    expect(await sixthWhileFifthCloses(page)).toEqual([
      "エラー 1",
      "エラー 2",
      "エラー 3",
      "エラー 4",
      "エラー 5",
      "エラー 6",
    ]);
    await expect(messages(page)).toHaveText(["エラー 1", "エラー 2", "エラー 3", "エラー 4", "エラー 6"]);
  });

  test("対照: 消える途中のトーストも数えると、いちばん古いトーストが余分に消える", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(toastDoc),
      "Array.prototype.filter.call(container.children, function(el) { return !el._closing; })",
      "Array.prototype.slice.call(container.children)"
    );
    await openSample(page, toastDoc, { classes, scripts: [script] });

    expect(await sixthWhileFifthCloses(page)).toEqual(["エラー 2", "エラー 3", "エラー 4", "エラー 5", "エラー 6"]);
    await expect(messages(page)).toHaveText(["エラー 2", "エラー 3", "エラー 4", "エラー 6"]);
  });

  /** × を押した直後（タイマーを 1 回まわしたあと）に、トーストがまだページにあるか */
  const thereRightAfterClose = (toast: Locator): Promise<boolean> =>
    closeButton(toast).evaluate(async (button) => {
      const el = button.closest("#toast-container > *");
      (button as HTMLElement).click();
      await new Promise((done) => setTimeout(done, 0));
      return el !== null && el.isConnected;
    });

  test("× を押すと、右へスライドして、フェードしながら消える", async ({ page }) => {
    await openSample(page, toastDoc, { classes, reducedMotion: false });
    await show(page, "toast-error");
    await show(page, "toast-warning");
    // 出るときの動きが終わってから、閉じるときの動きを記録する
    await expect(toasts(page).last()).toHaveCSS("opacity", "1");
    await recordToastTransitions(page);

    // 押した直後は、動かし始めたところで、まだページにある
    expect(await thereRightAfterClose(toasts(page).first())).toBe(true);
    await expect(toasts(page)).toHaveCount(1);
    expect(await transitions(page)).toEqual(expect.arrayContaining(["translate", "opacity"]));
    // もう 1 つのトーストは残る
    await expect(toasts(page)).toContainText("ストレージ容量が残りわずかです");
  });

  test("動きを減らす設定では、待たずに消える。「元に戻す」でも閉じる", async ({ page }) => {
    const errors = await openSample(page, toastDoc, { classes });

    await show(page, "toast-error");
    expect(await thereRightAfterClose(toasts(page))).toBe(false);

    await show(page, "toast-undo");
    await toasts(page).getByRole("button", { name: "元に戻す" }).click();
    await expect(toasts(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("対照: 動きを減らす設定を見ないと、見えないまましばらく残る", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), WAIT_LINE, WAIT_ALWAYS);
    await openSample(page, toastDoc, { classes, scripts: [script] });

    await show(page, "toast-error");
    expect(await thereRightAfterClose(toasts(page))).toBe(true);
    await expect(toasts(page)).toHaveCount(0);
  });

  test("キーボード: × に Tab で届き、Enter で閉じる", async ({ page }) => {
    await openSample(page, toastDoc, { classes });
    await show(page, "toast-error");

    await page.keyboard.press("Tab");
    await expect(closeButton(toasts(page))).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(toasts(page)).toHaveCount(0);
    // 見本はフォーカスを動かさない。ボタンごと消えるので、フォーカスの位置は無くなる
    expect(await focusedName(page)).toBe("(なし)");
  });

  // ページの先頭に置く、トーストのコンテナより前のボタン
  const BEFORE = '<button type="button" id="before">前のボタン</button>';
  // 消える動きを 30 秒に延ばす。その間に Tab を押すため
  const SLOW = "#toast-container > * { transition-duration: 30s; }";

  /** トーストを閉じ始めてから、コンテナより前のボタンで Tab を押す */
  const tabWhileClosing = async (page: Page): Promise<void> => {
    await show(page, "toast-error");
    await page.locator("#before").focus();
    await page.evaluate(() => {
      const w = window as unknown as ToastPage;
      w.closeToast(document.querySelector("#toast-container > *") as Element);
    });
    await page.keyboard.press("Tab");
  };

  test("消える途中のトーストには、Tab で入らない", async ({ page }) => {
    await openSample(page, toastDoc, { classes, reducedMotion: false, before: BEFORE, css: SLOW });

    await tabWhileClosing(page);

    // トーストを飛ばして、次のボタンへ進む
    await expect(showButton(page, "Success を表示")).toBeFocused();
    await expect(toasts(page)).toHaveCount(1);
  });

  test("対照: 消える途中のトーストを inert にしないと、消えかけの × に Tab が入る", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), "  toast.inert = true;\n", "");
    await openSample(page, toastDoc, { classes, reducedMotion: false, before: BEFORE, css: SLOW, scripts: [script] });

    await tabWhileClosing(page);

    await expect(closeButton(toasts(page))).toBeFocused();
  });

  /** Error と Warning を出し、Warning の × にフォーカスを置いて Escape を押す */
  const escapeInSecondToast = async (page: Page): Promise<void> => {
    await countOuterEscapes(page);
    await show(page, "toast-error");
    await show(page, "toast-warning");
    await closeButton(toasts(page).nth(1)).focus();
    await page.keyboard.press("Escape");
    await expect(toasts(page)).toHaveCount(1);
  };

  test("フォーカスがトーストの中にあるとき、Escape でそのトーストを閉じる。外側の部品には渡さない", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    await escapeInSecondToast(page);
    await expect(toasts(page)).toContainText("保存に失敗しました");
    expect(await outerEscapes(page)).toBe(0);

    // フォーカスが外にあるときの Escape は、トーストを閉じず、外側の部品に届く
    await showButton(page, "Success を表示").focus();
    await page.keyboard.press("Escape");
    await expect.poll(() => outerEscapes(page)).toBe(1);
    await expect(toasts(page)).toHaveCount(1);
  });

  test("対照: 伝わるのを止めないと、トーストを閉じた Escape が外側の部品にも届く", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), "  e.stopPropagation();\n", "");
    await openSample(page, toastDoc, { classes, scripts: [script] });

    await escapeInSecondToast(page);
    expect(await outerEscapes(page)).toBe(1);
  });

  test("対照: キャプチャで受けないと、止めても外側の部品に届く", async ({ page }) => {
    const script = replaceOnce(onlyScript(toastDoc), "}, true);", "});");
    await openSample(page, toastDoc, { classes, scripts: [script] });

    await escapeInSecondToast(page);
    expect(await outerEscapes(page)).toBe(1);
  });

  /** 先頭のトーストと、その × の位置（px） */
  const layout = (
    page: Page
  ): Promise<{ left: number; right: number; top: number; closeRight: number; overflow: number }> =>
    toasts(page)
      .first()
      .evaluate((toast) => {
        const rect = toast.getBoundingClientRect();
        const close = toast.querySelector('button[aria-label="閉じる"]') as Element;
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          closeRight: close.getBoundingClientRect().right,
          overflow: toast.scrollWidth - toast.clientWidth,
        };
      });

  const LONG = "a".repeat(120);

  test("空白のない長い文字列は折り返し、× がトーストの外へ出ない", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    await show(page, "toast-error", LONG);
    const result = await layout(page);
    expect(result.closeRight).toBeLessThanOrEqual(result.right);
    expect(result.overflow).toBe(0);
  });

  test("対照: 折り返しの指定を外すと、× がトーストの外へ押し出される", async ({ page }) => {
    const html = htmlWith(ERROR_TEMPLATE, (code) => replaceOnce(code, " min-w-0 break-words", ""));
    await openSample(page, toastDoc, { classes, html });

    await show(page, "toast-error", LONG);
    const result = await layout(page);
    expect(result.closeRight).toBeGreaterThan(result.right);
  });

  const NARROW = { width: 375, height: 700 };

  test("広い画面では、右上に 384px の幅で出る", async ({ page }) => {
    await openSample(page, toastDoc, { classes });

    await show(page, "toast-error");
    const result = await layout(page);
    expect(result.left).toBeCloseTo(600, 0);
    expect(result.right).toBeCloseTo(984, 0);
    expect(result.top).toBeCloseTo(16, 0);
  });

  test("狭い画面では、左右に 16px を空けて、画面の幅に収まる", async ({ page }) => {
    await openSample(page, toastDoc, { classes, viewport: NARROW });

    await show(page, "toast-error");
    const result = await layout(page);
    expect(result.left).toBeCloseTo(16, 0);
    expect(result.right).toBeCloseTo(359, 0);
  });

  test("対照: コンテナの幅を画面に合わせないと、狭い画面で左が切れる", async ({ page }) => {
    const html = htmlWith('id="toast-container"', (code) =>
      replaceOnce(
        code,
        'class="fixed top-4 right-4 left-4 z-50 flex flex-col gap-3 sm:left-auto sm:w-full sm:max-w-sm"',
        'class="fixed top-4 right-4 z-50 flex flex-col gap-3 w-full max-w-sm"'
      )
    );
    await openSample(page, toastDoc, { classes, html, viewport: NARROW });

    await show(page, "toast-error");
    const result = await layout(page);
    expect(result.left).toBeLessThan(0);
  });
});

test.describe("Toast と Date Picker を同じページに置く", () => {
  // translate-x-full・opacity-0・ease-in は、Toast の JavaScript が付け外しする
  const classes = ["translate-x-full", "opacity-0", "ease-in"];
  const datepicker = readDocSample("components/datepicker.md");
  // トーストのコンテナは、文書どおり、ほかの部品より後ろに置く。カレンダーの最後のボタンの次に、トーストの × が来る
  const both = combineSamples(datepicker, toastDoc);
  const toastScript = onlyScript(toastDoc);

  const toasts = (page: Page): Locator => page.locator("#toast-container > *");
  const calendar = (page: Page): Locator => page.locator("#dp-popup");
  const calendarTrigger = (page: Page): Locator => page.locator("#dp-trigger");

  /** Error のトーストを出し、カレンダーを開いてから、最後のボタン（今日）で Tab を押して、トーストの × へ移る */
  const tabFromCalendarToToast = async (page: Page): Promise<void> => {
    await page.evaluate(() => {
      (window as unknown as ToastPage).showToast("toast-error");
    });
    await calendarTrigger(page).click();
    await expect(calendar(page)).toBeVisible();
    // 開いてから少しして、フォーカスが日付に移る。移ってから、最後のボタンへ進む
    await expect(calendar(page).locator(":focus")).toHaveCount(1);
    await calendar(page).getByRole("button", { name: "今日" }).focus();
    await page.keyboard.press("Tab");
    await expect(toasts(page).locator('button[aria-label="閉じる"]')).toBeFocused();
    await afterTimers(page);
  };

  // Date Picker の JavaScript は HTML の中の <script> にあり、そのままだと Toast の JavaScript より先に動く。
  // 2 つ目は、Toast の JavaScript をページの先頭に置いて、Escape を受ける順番を入れ替える
  const ORDERS: Array<[string, OpenOptions]> = [
    ["Date Picker の JavaScript が先", {}],
    ["Toast の JavaScript が先", { scripts: [], before: `<script>\n${toastScript}\n</script>` }],
  ];

  for (const [order, options] of ORDERS) {
    test(`カレンダーから Tab でトーストへ移ると、カレンダーが閉じる。Escape はトーストだけを閉じる（${order}）`, async ({
      page,
    }) => {
      const errors = await openSample(page, both, { classes, ...options });
      await countOuterEscapes(page);

      await tabFromCalendarToToast(page);
      // 外へ出た時点で、カレンダーは閉じる
      await expect(calendar(page)).toBeHidden();
      await expect(calendarTrigger(page)).toHaveAttribute("aria-expanded", "false");

      await page.keyboard.press("Escape");
      await expect(toasts(page)).toHaveCount(0);
      // 閉じたのはトーストだけ。フォーカスを、カレンダーのボタンへ持っていかない
      expect(await focusedName(page)).toBe("(なし)");
      expect(await outerEscapes(page)).toBe(0);
      expect(errors).toEqual([]);
    });
  }

  test("対照: Tab のあとに確かめないと、トーストの中で押した Escape が、カレンダーも閉じてフォーカスを奪う", async ({
    page,
  }) => {
    const TAB = "if (e.key === 'Tab') {";
    const html = both.html.map((block) =>
      block.code.includes(TAB) ? replaceOnce(block.code, TAB, "if (e.key === 'Tab-off') {") : block.code
    );
    expect(html.join("\n")).not.toContain(TAB);
    await openSample(page, both, { classes, html });

    await tabFromCalendarToToast(page);
    await expect(calendar(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(toasts(page)).toHaveCount(0);
    await expect(calendar(page)).toBeHidden();
    await expect(calendarTrigger(page)).toBeFocused();
  });
});
