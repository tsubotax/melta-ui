/**
 * Modal の見本（components/modal.md）を、実ブラウザで読み込んで操作する検査。
 *
 * 見本に書かれたままの HTML・JavaScript を 1 枚のページにして開き、マウスとキーボードで操作する。
 * Toast・Dropdown・Date Picker と同じページに置いたときの動きも、ここで見る。
 * ページの組み立ては tests/support/sample-page.ts が行う。
 *
 * 見ていること:
 * - 開閉: ボタンで開き、×・ボタン・外側のクリック・Escape で閉じる。フォーカスは、開いたボタンに戻る
 * - 背面: 開いている間は操作できず、スクロールもしない。閉じると元に戻る
 * - フォーカストラップ: Tab と Shift+Tab が、モーダルと表示中の通知の中で循環する。<summary> や contenteditable の欄、
 *   tabindex="0" を付けた、スクロールする本文にも届く
 * - 中身が画面より高いとき: Dialog の中をスクロールして、上にも下にも届く
 * - モーダルの切り替え: 開いているモーダルから別のモーダルを開くと、先のモーダルが閉じる
 * - Toast: 開いている間に出たトーストも、押して閉じられる。重なったときは、トーストが上に来る
 * - Escape の順番: トースト・メニュー・カレンダーが先に閉じ、モーダルは次の Escape で閉じる。
 *   スクロールする本文の中に置いたメニューで、余白を押してフォーカスが本文へ移ったあとも、同じ順番になる
 *
 * 「対照」と付いた検査は、守りを 1 つ外すと不具合が実際に起きることを確かめる。
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readDocSample, replaceOnce } from "./support/doc-samples.js";
import {
  COMPOSING,
  KEYCODE_229,
  afterTimers,
  combineSamples,
  focusedName,
  onlyScript,
  openSample,
  sendComposingEscape,
  type ComposingMark,
} from "./support/sample-page.js";

const modalDoc = readDocSample("components/modal.md");
const toastDoc = readDocSample("components/toast.md");
const dropdown = readDocSample("components/dropdown.md");
const datepicker = readDocSample("components/datepicker.md");

const CONFIRM = "confirm-modal";
const FORM = "form-modal";
const ALERT = "alert-modal";

/** 見本の JavaScript が、ページのグローバルに定義するもの */
interface SamplePage {
  openModal(id: string, trigger?: Element | null): void;
  closeModal(id: string): void;
  showToast(templateId: string, message?: string): HTMLElement;
}

/** モーダルを開くボタン。0: 確認ダイアログ / 1: フォーム / 2: アラート */
const opener = (page: Page, index: number): Locator => page.locator('[aria-haspopup="dialog"]').nth(index);
/** モーダルの Dialog（画面を覆う枠）。モーダルの根は高さが無いので、表示中かどうかは Dialog で見る */
const dialog = (page: Page, id: string): Locator => page.locator(`#${id} [aria-modal="true"]`);
/** Dialog の中の、白い箱 */
const panel = (page: Page, id: string): Locator => dialog(page, id).locator("> div");
const closeButton = (page: Page, id: string): Locator => page.locator(`#${id} button[aria-label="閉じる"]`);
const buttonIn = (page: Page, id: string, label: string): Locator =>
  panel(page, id).locator("button", { hasText: label });

/** id のモーダルのコードブロックだけを edit で書き換えた、Modal の見本の HTML */
const modalHtmlWith = (id: string, edit: (code: string) => string): string[] => {
  const blocks = modalDoc.html.map((block) => block.code);
  const hits = blocks.filter((code) => code.includes(`id="${id}"`));
  if (hits.length !== 1) throw new Error(`id="${id}" を含むコードブロックが ${hits.length} 個あります（1 個のはず）`);
  return blocks.map((code) => (code === hits[0] ? edit(code) : code));
};

// Dialog（画面を覆う枠）と、その中の箱の class
const FRAME_CLASS = 'class="fixed inset-0 flex z-50 p-4 overflow-y-auto pointer-events-none"';
const PANEL_START = 'class="m-auto bg-white';

/** 箱の外（画面の左上の近く）を押す */
const clickOutside = (page: Page): Promise<void> => page.mouse.click(20, 20);
/** 箱の中（画面の中央）を押す */
const clickInside = (page: Page): Promise<void> => page.mouse.click(500, 350);

/** inert が付いている要素の数 */
const inertCount = (page: Page): Promise<number> => page.evaluate(() => document.querySelectorAll("[inert]").length);
const bodyOverflow = (page: Page): Promise<string> => page.evaluate(() => document.body.style.overflow);

test.describe("Modal の見本（components/modal.md）: 開閉", () => {
  test("ボタンで開き、最初のボタンにフォーカスが移る。閉じると、開いたボタンに戻る", async ({ page }) => {
    const errors = await openSample(page, modalDoc);

    await expect(dialog(page, CONFIRM)).toBeHidden();
    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await expect(dialog(page, CONFIRM)).toHaveAttribute("role", "dialog");
    // 見出しが、Dialog の名前になる
    await expect(page.getByRole("dialog", { name: "このアイテムを削除しますか？" })).toBeVisible();
    await expect(closeButton(page, CONFIRM)).toBeFocused();

    // × で閉じる
    await closeButton(page, CONFIRM).click();
    await expect(dialog(page, CONFIRM)).toBeHidden();
    await expect(opener(page, 0)).toBeFocused();

    // Footer のボタンで閉じる
    await opener(page, 0).click();
    await buttonIn(page, CONFIRM, "キャンセル").click();
    await expect(dialog(page, CONFIRM)).toBeHidden();
    await expect(opener(page, 0)).toBeFocused();

    // Escape で閉じる
    await opener(page, 0).click();
    await expect(closeButton(page, CONFIRM)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page, CONFIRM)).toBeHidden();
    await expect(opener(page, 0)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("箱の外を押すと閉じる。箱の中を押しても閉じない", async ({ page }) => {
    await openSample(page, modalDoc);

    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await clickInside(page);
    await expect(dialog(page, CONFIRM)).toBeVisible();

    await clickOutside(page);
    await expect(dialog(page, CONFIRM)).toBeHidden();
    await expect(opener(page, 0)).toBeFocused();
  });

  test("対照: Dialog の pointer-events-none を外すと、箱の外を押しても閉じない", async ({ page }) => {
    const html = modalHtmlWith(CONFIRM, (code) =>
      replaceOnce(code, FRAME_CLASS, 'class="fixed inset-0 flex z-50 p-4 overflow-y-auto"')
    );
    await openSample(page, modalDoc, { html });

    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    // 押した位置にあるのは Overlay ではなく、その上を覆う Dialog
    await clickOutside(page);
    await page.waitForTimeout(300);
    await expect(dialog(page, CONFIRM)).toBeVisible();
  });

  test("対照: 箱の pointer-events-auto を外すと、箱の中を押しただけで閉じる", async ({ page }) => {
    const html = modalHtmlWith(CONFIRM, (code) => replaceOnce(code, ' max-w-sm pointer-events-auto"', ' max-w-sm"'));
    await openSample(page, modalDoc, { html });

    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await clickInside(page);
    await expect(dialog(page, CONFIRM)).toBeHidden();
  });

  test("アラートは、箱の外を押しても閉じない。Escape とボタンでは閉じる", async ({ page }) => {
    await openSample(page, modalDoc);

    await opener(page, 2).click();
    await expect(dialog(page, ALERT)).toBeVisible();
    await expect(dialog(page, ALERT)).toHaveAttribute("role", "alertdialog");
    await clickOutside(page);
    await expect(dialog(page, ALERT)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog(page, ALERT)).toBeHidden();
    await expect(opener(page, 2)).toBeFocused();

    await opener(page, 2).click();
    await buttonIn(page, ALERT, "戻る").click();
    await expect(dialog(page, ALERT)).toBeHidden();
  });

  const GUARD = "if (!e.isComposing && e.keyCode !== 229) closeModal(modal.id);";

  /** フォームのモーダルを開き、タイトルの入力欄で、かな漢字変換を取り消す Escape を送る */
  const cancelCompositionInTitle = async (page: Page, mark: ComposingMark): Promise<void> => {
    await opener(page, 1).click();
    await page.locator("#item-title").fill("にゅうりょくちゅう");
    await sendComposingEscape(page, mark);
  };

  test("かな漢字変換を取り消す Escape では閉じない", async ({ page }) => {
    await openSample(page, modalDoc);

    await cancelCompositionInTitle(page, COMPOSING);
    await expect(dialog(page, FORM)).toBeVisible();
    await sendComposingEscape(page, KEYCODE_229);
    await expect(dialog(page, FORM)).toBeVisible();
    await expect(page.locator("#item-title")).toHaveValue("にゅうりょくちゅう");

    // 変換中でない Escape では閉じる
    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
  });

  test("対照: isComposing を見ないと、変換を取り消す Escape でモーダルが閉じる", async ({ page }) => {
    const script = replaceOnce(onlyScript(modalDoc), GUARD, "if (e.keyCode !== 229) closeModal(modal.id);");
    await openSample(page, modalDoc, { scripts: [script] });

    await cancelCompositionInTitle(page, COMPOSING);
    await expect(dialog(page, FORM)).toBeHidden();
  });

  test("対照: keyCode の 229 を見ないと、変換を取り消す Escape でモーダルが閉じる", async ({ page }) => {
    const script = replaceOnce(onlyScript(modalDoc), GUARD, "if (!e.isComposing) closeModal(modal.id);");
    await openSample(page, modalDoc, { scripts: [script] });

    await cancelCompositionInTitle(page, KEYCODE_229);
    await expect(dialog(page, FORM)).toBeHidden();
  });
});

test.describe("Modal の見本（components/modal.md）: 背面", () => {
  // ページの先頭に置く、モーダルを開く前から inert の部品
  const ALREADY_INERT = '<div id="already" inert><button type="button">最初から inert のボタン</button></div>';
  const alreadyInert = (page: Page): Promise<boolean> =>
    page.evaluate(() => (document.getElementById("already") as HTMLElement).inert);

  /** 開いて、閉じる */
  const openAndClose = async (page: Page): Promise<void> => {
    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page, CONFIRM)).toBeHidden();
  };

  test("開いている間は、背面のボタンにフォーカスを移せない。閉じると移せる", async ({ page }) => {
    await openSample(page, modalDoc);

    await opener(page, 0).click();
    await expect(closeButton(page, CONFIRM)).toBeFocused();
    expect(await inertCount(page)).toBeGreaterThan(0);
    // 背面のボタン（フォームのモーダルを開くボタン）へフォーカスを移そうとしても、動かない
    await opener(page, 1).evaluate((button: HTMLElement) => button.focus());
    await expect(closeButton(page, CONFIRM)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog(page, CONFIRM)).toBeHidden();
    expect(await inertCount(page)).toBe(0);
    await opener(page, 1).evaluate((button: HTMLElement) => button.focus());
    await expect(opener(page, 1)).toBeFocused();
  });

  test("開く前から inert の部品は、閉じたあとも inert のまま", async ({ page }) => {
    await openSample(page, modalDoc, { before: ALREADY_INERT });

    await openAndClose(page);
    expect(await alreadyInert(page)).toBe(true);
    expect(await inertCount(page)).toBe(1);
  });

  test("対照: すでに inert の部品も数えると、閉じたときに、その inert まで外す", async ({ page }) => {
    const script = replaceOnce(
      onlyScript(modalDoc),
      "      if (!el.inert) background.push(el);\n",
      "      background.push(el);\n"
    );
    await openSample(page, modalDoc, { before: ALREADY_INERT, scripts: [script] });

    await openAndClose(page);
    expect(await alreadyInert(page)).toBe(false);
  });

  // 背面を、縦にスクロールできる高さにする
  const TALL_PAGE = "body { height: 3000px; }";
  const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY);

  /** モーダルを開いて、箱の外でホイールを回す */
  const wheelBehindModal = async (page: Page): Promise<void> => {
    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await page.mouse.move(20, 20);
    await page.mouse.wheel(0, 600);
  };

  test("開いている間は、背面がスクロールしない。閉じるとスクロールできる", async ({ page }) => {
    await openSample(page, modalDoc, { css: TALL_PAGE });

    await wheelBehindModal(page);
    expect(await bodyOverflow(page)).toBe("hidden");
    await page.waitForTimeout(300);
    expect(await scrollY(page)).toBe(0);

    await page.keyboard.press("Escape");
    await expect(dialog(page, CONFIRM)).toBeHidden();
    expect(await bodyOverflow(page)).toBe("");
    await page.mouse.wheel(0, 600);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
  });

  test("対照: body のスクロールを止めないと、開いている間に背面がスクロールする", async ({ page }) => {
    const script = replaceOnce(onlyScript(modalDoc), "  document.body.style.overflow = 'hidden';\n", "");
    await openSample(page, modalDoc, { css: TALL_PAGE, scripts: [script] });

    await wheelBehindModal(page);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
  });
});

test.describe("Modal の見本（components/modal.md）: 中身が画面より高いとき", () => {
  // フォームのモーダル（高さ 約 430px）が収まらない高さ
  const LOW = { width: 1000, height: 320 };

  /** × の上端と、「保存する」の下端の位置（px）、Dialog のスクロール量 */
  const positions = (page: Page): Promise<{ closeTop: number; submitBottom: number; scrollTop: number }> =>
    page.evaluate((id) => {
      const root = document.getElementById(id) as HTMLElement;
      const frame = root.querySelector('[aria-modal="true"]') as HTMLElement;
      const close = root.querySelector('button[aria-label="閉じる"]') as HTMLElement;
      const submit = root.querySelector('button[type="submit"]') as HTMLElement;
      return {
        closeTop: close.getBoundingClientRect().top,
        submitBottom: submit.getBoundingClientRect().bottom,
        scrollTop: frame.scrollTop,
      };
    }, FORM);

  /** フォームのモーダルを開いて、箱の上でホイールを下へ回す */
  const openAndWheelDown = async (page: Page): Promise<void> => {
    await opener(page, 1).click();
    await expect(dialog(page, FORM)).toBeVisible();
    await page.mouse.move(500, 160);
    await page.mouse.wheel(0, 600);
  };

  test("Dialog の中をスクロールして、上の × にも、下のボタンにも届く", async ({ page }) => {
    const errors = await openSample(page, modalDoc, { viewport: LOW });

    await opener(page, 1).click();
    await expect(dialog(page, FORM)).toBeVisible();
    // 開いた時点で、箱の上端（×）は画面の中にあり、下のボタンは画面の外にある
    const atOpen = await positions(page);
    expect(atOpen.closeTop).toBeGreaterThanOrEqual(0);
    expect(atOpen.submitBottom).toBeGreaterThan(LOW.height);

    // 箱の上でホイールを回すと、下のボタンまで届く
    await page.mouse.move(500, 160);
    await page.mouse.wheel(0, 600);
    await expect.poll(async () => (await positions(page)).submitBottom).toBeLessThanOrEqual(LOW.height);
    expect((await positions(page)).scrollTop).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test("Tab で進むと、フォーカスのあるボタンまでスクロールする", async ({ page }) => {
    await openSample(page, modalDoc, { viewport: LOW });

    await opener(page, 1).click();
    await expect(closeButton(page, FORM)).toBeFocused();
    // × → タイトル → 説明 → キャンセル → 保存する
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    await expect(buttonIn(page, FORM, "保存する")).toBeFocused();
    await expect.poll(async () => (await positions(page)).submitBottom).toBeLessThanOrEqual(LOW.height);
  });

  test("対照: Dialog の overflow-y-auto を外すと、下のボタンに届かない", async ({ page }) => {
    const html = modalHtmlWith(FORM, (code) =>
      replaceOnce(code, FRAME_CLASS, 'class="fixed inset-0 flex z-50 p-4 pointer-events-none"')
    );
    await openSample(page, modalDoc, { html, viewport: LOW });

    await openAndWheelDown(page);
    await page.waitForTimeout(300);
    const result = await positions(page);
    expect(result.scrollTop).toBe(0);
    expect(result.submitBottom).toBeGreaterThan(LOW.height);
  });

  test("対照: 箱を items-center で中央に置くと、上の × が画面の外に切れて届かない", async ({ page }) => {
    const html = modalHtmlWith(FORM, (code) =>
      replaceOnce(
        replaceOnce(
          code,
          FRAME_CLASS,
          'class="fixed inset-0 flex items-center justify-center z-50 p-4 overflow-y-auto pointer-events-none"'
        ),
        PANEL_START,
        'class="bg-white'
      )
    );
    await openSample(page, modalDoc, { html, viewport: LOW });

    await opener(page, 1).click();
    await expect(dialog(page, FORM)).toBeVisible();
    // いちばん上までスクロールした状態でも、× は画面の上の外にある
    const result = await positions(page);
    expect(result.scrollTop).toBe(0);
    expect(result.closeTop).toBeLessThan(0);
  });
});

test.describe("Modal の見本（components/modal.md）: モーダルの切り替え", () => {
  /**
   * フォームのモーダルを開き、その中の「キャンセル」から、アラートのモーダルへ切り替える。
   * 返り値は、切り替えの間に、背面のボタン（フォームを開いたボタン）へフォーカスが戻った回数
   */
  const switchToAlert = async (page: Page): Promise<number> => {
    await opener(page, 1).click();
    await expect(closeButton(page, FORM)).toBeFocused();
    await page.evaluate((id) => {
      const counter = window as unknown as { __refocus: number };
      counter.__refocus = 0;
      const openers = document.querySelectorAll('[aria-haspopup="dialog"]');
      openers[1].addEventListener("focus", () => {
        counter.__refocus += 1;
      });
      // 「キャンセル」を、アラートへ切り替えるボタンにする
      const cancel = document.querySelector(`#${id} form button[type="button"]`) as HTMLElement;
      cancel.setAttribute("onclick", "openModal('alert-modal', this)");
    }, FORM);

    await buttonIn(page, FORM, "キャンセル").click();
    await expect(dialog(page, ALERT)).toBeVisible();
    return page.evaluate(() => (window as unknown as { __refocus: number }).__refocus);
  };

  test("別のモーダルを開くと、先のモーダルが閉じる。閉じたあとは、最初に開いたボタンへ戻る", async ({ page }) => {
    const errors = await openSample(page, modalDoc);

    // 切り替えの途中で、背面のボタンにフォーカスを戻さない
    expect(await switchToAlert(page)).toBe(0);
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(closeButton(page, ALERT)).toBeFocused();

    // 閉じたモーダルを閉じようとしても、開いているモーダルは閉じない
    await page.evaluate((id) => (window as unknown as SamplePage).closeModal(id), FORM);
    await expect(dialog(page, ALERT)).toBeVisible();

    // 閉じると、フォームを開いたボタンへ戻り、背面は元に戻る
    await page.keyboard.press("Escape");
    await expect(dialog(page, ALERT)).toBeHidden();
    await expect(opener(page, 1)).toBeFocused();
    expect(await inertCount(page)).toBe(0);
    expect(await bodyOverflow(page)).toBe("");
    expect(errors).toEqual([]);
  });

  test("対照: 切り替えの前に戻す相手を外さないと、背面のボタンに一度フォーカスが戻る", async ({ page }) => {
    const script = replaceOnce(onlyScript(modalDoc), "    currentModal._trigger = null;\n", "");
    await openSample(page, modalDoc, { scripts: [script] });

    expect(await switchToAlert(page)).toBe(1);
  });
});

test.describe("Modal と Toast を同じページに置く", () => {
  // translate-x-full・opacity-0・ease-in は、Toast の JavaScript が付け外しする
  const classes = ["translate-x-full", "opacity-0", "ease-in"];
  // トーストのコンテナは、モーダルより後ろに置く（components/toast.md §6-1）
  const modalThenToast = combineSamples(modalDoc, toastDoc);
  const modalScript = onlyScript(modalDoc);
  const toastScript = onlyScript(toastDoc);

  const toasts = (page: Page): Locator => page.locator("#toast-container > *");
  const toastClose = (toast: Locator): Locator => toast.locator('button[aria-label="閉じる"]');
  const showError = (page: Page, count = 1): Promise<void> =>
    page.evaluate((times) => {
      for (let i = 0; i < times; i++) (window as unknown as SamplePage).showToast("toast-error");
    }, count);

  /** locator の中央を、座標で押す。操作できない要素でも、その位置を押す */
  const clickAt = async (page: Page, target: Locator): Promise<void> => {
    const box = await target.boundingBox();
    if (!box) throw new Error("押す相手が表示されていません");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  /** モーダルを開いてからトーストを出し、その × の位置を押す */
  const pressToastCloseWhileOpen = async (page: Page): Promise<void> => {
    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await showError(page);
    await expect(toasts(page)).toHaveCount(1);
    await clickAt(page, toastClose(toasts(page)));
  };

  test("開いている間に出たトーストも、× を押して閉じられる", async ({ page }) => {
    const errors = await openSample(page, modalThenToast, { classes });

    await pressToastCloseWhileOpen(page);
    await expect(toasts(page)).toHaveCount(0);
    // モーダルは開いたまま
    await expect(dialog(page, CONFIRM)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("対照: 通知のコンテナも inert にすると、トーストを閉じられず、押した位置の Overlay がモーダルを閉じる", async ({
    page,
  }) => {
    const script = replaceOnce(
      modalScript,
      "      if (el === modal || el.matches(MODAL_KEEP)) return;\n",
      "      if (el === modal) return;\n"
    );
    await openSample(page, modalThenToast, { classes, scripts: [script, toastScript] });

    await pressToastCloseWhileOpen(page);
    await expect(dialog(page, CONFIRM)).toBeHidden();
    await expect(toasts(page)).toHaveCount(1);
  });

  /** モーダルを開いてトーストを出し、トーストの × にフォーカスを置いて Escape を押す */
  const escapeInToastWhileOpen = async (page: Page): Promise<void> => {
    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await showError(page);
    await toastClose(toasts(page)).focus();
    await page.keyboard.press("Escape");
    await expect(toasts(page)).toHaveCount(0);
  };

  test("トーストの中で押した Escape は、トーストだけを閉じる。次の Escape でモーダルが閉じる", async ({ page }) => {
    await openSample(page, modalThenToast, { classes });

    await escapeInToastWhileOpen(page);
    await expect(dialog(page, CONFIRM)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog(page, CONFIRM)).toBeHidden();
    await expect(opener(page, 0)).toBeFocused();
  });

  test("対照: トーストが Escape を止めないと、1 回の Escape でモーダルまで閉じる", async ({ page }) => {
    const script = replaceOnce(toastScript, "  e.stopPropagation();\n", "");
    await openSample(page, modalThenToast, { classes, scripts: [modalScript, script] });

    await escapeInToastWhileOpen(page);
    await expect(dialog(page, CONFIRM)).toBeHidden();
  });

  // トーストがモーダルの箱に重なる幅
  const NARROW = { width: 375, height: 700 };

  /**
   * 狭い画面でモーダルを開き、トーストを 5 つ出す。トーストは上から積まれて、モーダルの箱に重なる。
   * 返り値は、× がモーダルの箱の中に収まっているトーストの番号（無ければ -1）と、
   * その × の位置でいちばん上にある要素が、トーストの中か、モーダルの中か。
   * 文字の折り返しでトーストの高さが変わっても成り立つよう、重なるトーストは位置から探す
   */
  const toastOverPanel = async (page: Page): Promise<{ index: number; top: "toast" | "modal" | "other" }> => {
    await opener(page, 0).click();
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await showError(page, 5);
    await expect(toasts(page)).toHaveCount(5);

    return page.evaluate((id) => {
      const box = (document.querySelector(`#${id} [aria-modal="true"] > div`) as Element).getBoundingClientRect();
      const buttons = Array.from(document.querySelectorAll('#toast-container > * button[aria-label="閉じる"]'));
      const index = buttons.findIndex((button) => {
        const rect = button.getBoundingClientRect();
        return rect.top > box.top && rect.bottom < box.bottom && rect.left > box.left && rect.right < box.right;
      });
      if (index === -1) return { index, top: "other" as const };
      const rect = buttons[index].getBoundingClientRect();
      const el = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (el !== null && el.closest("#toast-container") !== null) return { index, top: "toast" as const };
      if (el !== null && el.closest(`#${id}`) !== null) return { index, top: "modal" as const };
      return { index, top: "other" as const };
    }, CONFIRM);
  };

  test("モーダルと重なったトーストは、モーダルの上に出て、× を押せる", async ({ page }) => {
    await openSample(page, modalThenToast, { classes, viewport: NARROW });

    const { index, top } = await toastOverPanel(page);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(top).toBe("toast");
    await clickAt(page, toastClose(toasts(page).nth(index)));
    await expect(toasts(page)).toHaveCount(4);
    await expect(dialog(page, CONFIRM)).toBeVisible();
  });

  test("対照: トーストのコンテナをモーダルより前に置くと、重なった × がモーダルの下に隠れる", async ({ page }) => {
    await openSample(page, combineSamples(toastDoc, modalDoc), { classes, viewport: NARROW });

    const { index, top } = await toastOverPanel(page);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(top).toBe("modal");
  });
});

test.describe("Modal の中に Dropdown・Date Picker を置く", () => {
  /** フォームのモーダルの Footer の前に extra を差し込んだ、Modal の見本の HTML */
  const formWith = (extra: string): string[] =>
    modalHtmlWith(FORM, (code) => replaceOnce(code, "        <!-- Footer -->", `${extra}\n        <!-- Footer -->`));

  // フォームのモーダルの中に、Dropdown の 1 つ目の見本を置いた HTML
  const withMenu = formWith(dropdown.html[0].code);
  const modalScript = onlyScript(modalDoc);
  const dropdownScript = onlyScript(dropdown);
  const menuTrigger = (page: Page): Locator => page.locator("#menu-trigger");
  const menu = (page: Page): Locator => page.locator("#basic-menu");

  /** モーダルを開き、その中のメニューを開く */
  const openMenuInModal = async (page: Page): Promise<void> => {
    await opener(page, 1).click();
    await expect(dialog(page, FORM)).toBeVisible();
    await menuTrigger(page).click();
    await expect(menu(page)).toBeVisible();
  };

  /** モーダルを開き、その中のメニューを開いて、Escape を押す。メニューは閉じる */
  const escapeInMenu = async (page: Page): Promise<void> => {
    await openMenuInModal(page);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(menuTrigger(page)).toHaveAttribute("aria-expanded", "false");
  };

  test("メニューを開いているときの Escape は、メニューだけを閉じる。次の Escape でモーダルが閉じる", async ({ page }) => {
    const errors = await openSample(page, modalDoc, { html: withMenu, scripts: [modalScript, dropdownScript] });

    await escapeInMenu(page);
    await expect(dialog(page, FORM)).toBeVisible();
    await expect(menuTrigger(page)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(opener(page, 1)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: メニューが Escape を止めないと、1 回の Escape でモーダルまで閉じる", async ({ page }) => {
    const script = replaceOnce(
      dropdownScript,
      "    e.preventDefault();\n    e.stopPropagation();\n    return;\n",
      "    e.preventDefault();\n    return;\n"
    );
    await openSample(page, modalDoc, { html: withMenu, scripts: [modalScript, script] });

    await escapeInMenu(page);
    await expect(dialog(page, FORM)).toBeHidden();
  });

  // フォームのモーダルの中に、スクロールする本文（§6-4 の注記の形）を置き、その中に Dropdown の 1 つ目の見本を置いた HTML
  const withMenuInScroll = formWith(
    [
      '        <div id="scroll-body" role="region" aria-label="本文" tabindex="0" class="max-h-64 overflow-y-auto">',
      dropdown.html[0].code,
      '          <div class="h-96"></div>',
      "        </div>",
    ].join("\n")
  );

  /** モーダルを開き、スクロールする本文の中のメニューを開いて、メニューの余白（上端）を押す。フォーカスは、本文へ移る */
  const pressPaddingInScroll = async (page: Page): Promise<void> => {
    await openMenuInModal(page);
    await menu(page).click({ position: { x: 20, y: 2 } });
    await expect(menu(page)).toBeVisible();
    expect(await focusedName(page)).toBe("scroll-body");
  };

  test("スクロールする本文の中のメニューで、余白を押したあとの Escape も、メニューだけを閉じる", async ({ page }) => {
    const errors = await openSample(page, modalDoc, { html: withMenuInScroll, scripts: [modalScript, dropdownScript] });

    await pressPaddingInScroll(page);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(menuTrigger(page)).toHaveAttribute("aria-expanded", "false");
    await expect(menuTrigger(page)).toBeFocused();
    await expect(dialog(page, FORM)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(opener(page, 1)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: Escape を、フォーカスがどこにも無いときしか見ないと、モーダルが閉じて、メニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(
      dropdownScript,
      "      return e.target.contains(menu) || ",
      "      return e.target === document.body || "
    );
    await openSample(page, modalDoc, { html: withMenuInScroll, scripts: [modalScript, script] });

    await pressPaddingInScroll(page);
    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(menuTrigger(page)).toHaveAttribute("aria-expanded", "true");
  });

  test("スクロールする本文の中のメニューで、余白を押したあとの Tab も、メニューを閉じる", async ({ page }) => {
    await openSample(page, modalDoc, { html: withMenuInScroll, scripts: [modalScript, dropdownScript] });

    await pressPaddingInScroll(page);
    await page.keyboard.press("Tab");
    await expect.poll(() => focusedName(page)).not.toBe("scroll-body");
    await expect(menu(page)).toBeHidden();
    await expect(menuTrigger(page)).toHaveAttribute("aria-expanded", "false");
    await expect(dialog(page, FORM)).toBeVisible();
  });

  test("対照: Tab を、フォーカスがどこにも無いときしか見ないと、本文へ移ったあとのメニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(dropdownScript, "!e.target.contains(menu) && ", "e.target !== document.body && ");
    await openSample(page, modalDoc, { html: withMenuInScroll, scripts: [modalScript, script] });

    await pressPaddingInScroll(page);
    await page.keyboard.press("Tab");
    await expect.poll(() => focusedName(page)).not.toBe("scroll-body");
    await afterTimers(page);
    await expect(menu(page)).toBeVisible();
  });

  /** モーダルを開き、その中のメニューを開いて、入力欄を右クリックする。フォーカスは入力欄へ移り、click は起きない */
  const rightClickFieldWhileMenuOpen = async (page: Page): Promise<void> => {
    // ブラウザのメニューは出さない
    await page.evaluate(() => document.addEventListener("contextmenu", (event) => event.preventDefault()));
    await openMenuInModal(page);
    await page.locator("#item-title").click({ button: "right" });
    await expect(page.locator("#item-title")).toBeFocused();
  };

  test("メニューを開いたまま、ほかの場所を右クリックすると、メニューが閉じる。次の Escape は、モーダルを閉じる", async ({ page }) => {
    const errors = await openSample(page, modalDoc, { html: withMenu, scripts: [modalScript, dropdownScript] });

    await rightClickFieldWhileMenuOpen(page);
    await expect(menu(page)).toBeHidden();
    await expect(menuTrigger(page)).toHaveAttribute("aria-expanded", "false");

    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(opener(page, 1)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: contextmenu を見ないと、右クリックのあとの Escape でモーダルが閉じて、メニューが開いたまま残る", async ({ page }) => {
    const script = replaceOnce(dropdownScript, "addEventListener('contextmenu'", "addEventListener('contextmenu-off'");
    await openSample(page, modalDoc, { html: withMenu, scripts: [modalScript, script] });

    await rightClickFieldWhileMenuOpen(page);
    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(menuTrigger(page)).toHaveAttribute("aria-expanded", "true");
  });

  // Date Picker の見本は、HTML のコードブロックが 2 つ（部品と、<script>）
  const KEYDOWN = "addEventListener('keydown'";
  /** フォームのモーダルの中に Date Picker を置いたページ。edit で、Date Picker の <script> を書き換える */
  const withCalendar = (edit: (code: string) => string = (code) => code): string[] => {
    const part = datepicker.html.filter((block) => !block.code.includes(KEYDOWN));
    const script = datepicker.html.filter((block) => block.code.includes(KEYDOWN));
    if (part.length !== 1 || script.length !== 1) {
      throw new Error(`Date Picker のコードブロックが、部品 ${part.length} 個・<script> ${script.length} 個です（1 個ずつのはず）`);
    }
    return [...formWith(part[0].code), edit(script[0].code)];
  };
  const calendarTrigger = (page: Page): Locator => page.locator("#dp-trigger");
  const calendar = (page: Page): Locator => page.locator("#dp-popup");

  /** モーダルを開き、その中のカレンダーを開いて、Escape を押す */
  const escapeInCalendar = async (page: Page): Promise<void> => {
    await opener(page, 1).click();
    await expect(dialog(page, FORM)).toBeVisible();
    await calendarTrigger(page).click();
    await expect(calendar(page)).toBeVisible();
    // 開いてから少しして、フォーカスが日付に移る。移ってから押す
    await expect(calendar(page).locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(calendar(page)).toBeHidden();
    await expect(calendarTrigger(page)).toHaveAttribute("aria-expanded", "false");
  };

  test("カレンダーを開いているときの Escape は、カレンダーだけを閉じる。次の Escape でモーダルが閉じる", async ({ page }) => {
    const errors = await openSample(page, modalDoc, { html: withCalendar() });

    await escapeInCalendar(page);
    await expect(dialog(page, FORM)).toBeVisible();
    await expect(calendarTrigger(page)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog(page, FORM)).toBeHidden();
    await expect(opener(page, 1)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: カレンダーが Escape を止めないと、1 回の Escape でモーダルまで閉じる", async ({ page }) => {
    const html = withCalendar((code) => replaceOnce(code, "        e.stopPropagation();\n", ""));
    await openSample(page, modalDoc, { html });

    await escapeInCalendar(page);
    await expect(dialog(page, FORM)).toBeHidden();
  });
});

test.describe("Dropdown のアイテムから Modal を開く", () => {
  const ITEM_ALERT = `onclick="alert('編集')"`;
  const scripts = [onlyScript(modalDoc), onlyScript(dropdown)];
  /** Modal の見本の後ろに、Dropdown の 1 つ目の見本を置いた HTML。「編集」を押すと、onclick の処理が動く */
  const htmlWith = (onclick: string): string[] => [
    ...modalDoc.html.map((block) => block.code),
    replaceOnce(dropdown.html[0].code, ITEM_ALERT, `onclick="${onclick}"`),
  ];

  /** メニューの「編集」から確認ダイアログを開いて、Escape で閉じる */
  const openFromItemAndClose = async (page: Page): Promise<void> => {
    await page.locator("#menu-trigger").click();
    await page.locator("#basic-menu").locator('[role="menuitem"]', { hasText: "編集" }).click();
    // モーダルが開き、メニューは閉じる。フォーカスは、モーダルの中に残る
    await expect(dialog(page, CONFIRM)).toBeVisible();
    await expect(page.locator("#basic-menu")).toBeHidden();
    await expect(closeButton(page, CONFIRM)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog(page, CONFIRM)).toBeHidden();
  };

  test("戻す相手にメニューを開いたボタンを渡すと、閉じたあと、そのボタンへ戻る", async ({ page }) => {
    const html = htmlWith("openModal('confirm-modal', document.getElementById('menu-trigger'))");
    const errors = await openSample(page, modalDoc, { html, scripts });

    await openFromItemAndClose(page);
    await expect(page.locator("#menu-trigger")).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("対照: 戻す相手に、閉じたメニューのアイテムを渡すと、閉じたあとにフォーカスの位置が無くなる", async ({ page }) => {
    await openSample(page, modalDoc, { html: htmlWith("openModal('confirm-modal', this)"), scripts });

    await openFromItemAndClose(page);
    // 非表示になった要素からフォーカスが外れるのは、次の描画のあと
    await expect.poll(() => focusedName(page)).toBe("(なし)");
  });
});

test.describe("Modal の見本（components/modal.md）: フォーカストラップ", () => {
  const modalScript = onlyScript(modalDoc);

  /** 確認ダイアログから Footer を外し、箱の最後に extra を足した、Modal の見本の HTML */
  const footerless = (extra: string): string[] =>
    modalHtmlWith(CONFIRM, (code) => {
      const start = code.indexOf("      <!-- Footer -->");
      const end = code.lastIndexOf("    </div>\n  </div>\n</div>");
      if (start === -1 || end < start) throw new Error("確認ダイアログの Footer が見つかりません");
      return `${code.slice(0, start)}${extra}\n${code.slice(end)}`;
    });

  /** フォーカスのある要素の呼び名（id、aria-label、文字の順）。通知の中の要素には「通知の」を付ける */
  const focusLabel = (page: Page): Promise<string> =>
    page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return "(なし)";
      const where = el.closest("#toast-container") ? "通知の " : "";
      return where + (el.id || el.getAttribute("aria-label") || (el.textContent ?? "").trim());
    });

  /** Tab（back が true なら Shift+Tab）を times 回押す。返り値は、押すたびにフォーカスのあった要素の呼び名 */
  const tabThrough = async (page: Page, times: number, back = false): Promise<string[]> => {
    const names: string[] = [];
    for (let i = 0; i < times; i++) {
      await page.keyboard.press(back ? "Shift+Tab" : "Tab");
      names.push(await focusLabel(page));
    }
    return names;
  };

  /** 確認ダイアログを開く。フォーカスは × にある */
  const openConfirm = async (page: Page): Promise<void> => {
    await opener(page, 0).click();
    await expect(closeButton(page, CONFIRM)).toBeFocused();
  };

  /**
   * モーダルを開いたあとに、ページの最後（first が true なら最初）へボタンを足す。
   * 開いたあとに足した要素は inert にならない（§6-4 の注記）ので、Tab がモーダルの外へ出たら、ここに来る
   */
  const addLateButton = (page: Page, first = false): Promise<void> =>
    page.evaluate((atStart) => {
      const late = document.createElement("button");
      late.id = "late";
      late.type = "button";
      late.textContent = "あとから足したボタン";
      if (atStart) document.body.prepend(late);
      else document.body.append(late);
    }, first);

  // 端で折り返す処理（Tab と Shift+Tab）
  const WRAP_FORWARD =
    "    if (!inside || active === last || (last.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)) {\n" +
    "      e.preventDefault();\n      first.focus();\n    }\n";
  const AFTER_LAST = " || (last.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)";
  const BEFORE_FIRST = " || (first.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_PRECEDING)";

  test("Tab と Shift+Tab は、モーダルの中で循環する。開いたあとに足された要素へは出ない", async ({ page }) => {
    const errors = await openSample(page, modalDoc);

    await openConfirm(page);
    await addLateButton(page);
    expect(await tabThrough(page, 4)).toEqual(["キャンセル", "削除する", "閉じる", "キャンセル"]);
    expect(await tabThrough(page, 4, true)).toEqual(["閉じる", "削除する", "キャンセル", "閉じる"]);
    expect(errors).toEqual([]);
  });

  test("対照: 最後の要素で折り返さないと、開いたあとに足された要素へ Tab で出る", async ({ page }) => {
    const script = replaceOnce(modalScript, WRAP_FORWARD, "");
    await openSample(page, modalDoc, { scripts: [script] });

    await openConfirm(page);
    await addLateButton(page);
    expect(await tabThrough(page, 3)).toEqual(["キャンセル", "削除する", "late"]);
  });

  // 箱の最後に置く「詳細を表示」。閉じている間、中のリンクにはフォーカスできない
  const DETAILS = [
    '      <div class="px-6 pb-4">',
    '        <details id="more">',
    '          <summary id="more-summary">詳細を表示</summary>',
    '          <p>削除したアイテムは、<a id="more-link" href="#help">ヘルプ</a>の手順で戻せます。</p>',
    "        </details>",
    "      </div>",
  ].join("\n");

  test("最後が「詳細を表示」のモーダルでも、Tab で届く。閉じている中身は数えない", async ({ page }) => {
    const errors = await openSample(page, modalDoc, { html: footerless(DETAILS) });

    await openConfirm(page);
    // 閉じている間は、× と「詳細を表示」の 2 つを回る
    expect(await tabThrough(page, 3)).toEqual(["more-summary", "閉じる", "more-summary"]);
    expect(await tabThrough(page, 2, true)).toEqual(["閉じる", "more-summary"]);

    // 開くと、中のリンクにも届く
    await page.keyboard.press("Enter");
    await expect(page.locator("#more")).toHaveAttribute("open", "");
    expect(await tabThrough(page, 3)).toEqual(["more-link", "閉じる", "more-summary"]);
    expect(await tabThrough(page, 3, true)).toEqual(["閉じる", "more-link", "more-summary"]);
    expect(errors).toEqual([]);
  });

  test("対照: <summary> を数えないと、最後にある「詳細を表示」に Tab で届かない", async ({ page }) => {
    const script = replaceOnce(modalScript, "details > summary:first-of-type, ", "");
    await openSample(page, modalDoc, { html: footerless(DETAILS), scripts: [script] });

    await openConfirm(page);
    expect(await tabThrough(page, 2)).toEqual(["閉じる", "閉じる"]);
  });

  test("対照: 閉じた中身を除かないと、中のリンクを数えて、Shift+Tab が × から動かない", async ({ page }) => {
    const script = replaceOnce(
      modalScript,
      "        !el.closest('details:not([open]) > :not(summary:first-of-type)') &&\n",
      ""
    );
    await openSample(page, modalDoc, { html: footerless(DETAILS), scripts: [script] });

    await openConfirm(page);
    expect(await tabThrough(page, 2, true)).toEqual(["閉じる", "閉じる"]);
  });

  // 箱の最後に置く、書き込める欄。contenteditable の要素は、tabIndex が -1 と返る
  const MEMO =
    '      <div class="px-6 pb-4"><div id="memo" contenteditable="true" class="border border-slate-300 rounded-lg p-2 text-sm">メモ</div></div>';

  test("最後が contenteditable の欄のモーダルでも、Tab で届く", async ({ page }) => {
    await openSample(page, modalDoc, { html: footerless(MEMO) });

    await openConfirm(page);
    expect(await tabThrough(page, 3)).toEqual(["memo", "閉じる", "memo"]);
    expect(await tabThrough(page, 2, true)).toEqual(["閉じる", "memo"]);
  });

  test("対照: tabIndex の値だけで判定すると、contenteditable の欄に Tab で届かない", async ({ page }) => {
    const script = replaceOnce(modalScript, "!(el.hasAttribute('tabindex') && el.tabIndex < 0)", "el.tabIndex >= 0");
    await openSample(page, modalDoc, { html: footerless(MEMO), scripts: [script] });

    await openConfirm(page);
    expect(await tabThrough(page, 2)).toEqual(["閉じる", "閉じる"]);
  });

  // translate-x-full・opacity-0・ease-in は、Toast の JavaScript が付け外しする
  const toastClasses = ["translate-x-full", "opacity-0", "ease-in"];
  const modalThenToast = combineSamples(modalDoc, toastDoc);

  /** 確認ダイアログを開いて、Error のトーストを 1 つ出す */
  const openConfirmWithToast = async (page: Page): Promise<void> => {
    await openConfirm(page);
    await page.evaluate(() => {
      (window as unknown as SamplePage).showToast("toast-error");
    });
    await expect(page.locator("#toast-container > *")).toHaveCount(1);
  };

  test("表示中の通知の × も、Tab の循環に入る", async ({ page }) => {
    const errors = await openSample(page, modalThenToast, { classes: toastClasses });

    await openConfirmWithToast(page);
    expect(await tabThrough(page, 4)).toEqual(["キャンセル", "削除する", "通知の 閉じる", "閉じる"]);
    expect(await tabThrough(page, 2, true)).toEqual(["通知の 閉じる", "削除する"]);
    expect(errors).toEqual([]);
  });

  test("対照: 循環に通知を含めないと、通知の × に Tab で届かない", async ({ page }) => {
    const script = replaceOnce(
      modalScript,
      "    return modal.contains(el) || el.closest(MODAL_KEEP);\n",
      "    return modal.contains(el);\n"
    );
    await openSample(page, modalThenToast, { classes: toastClasses, scripts: [script, onlyScript(toastDoc)] });

    await openConfirmWithToast(page);
    expect(await tabThrough(page, 3)).toEqual(["キャンセル", "削除する", "閉じる"]);
  });

  // 箱の最後に置く、結果の文。スクリプトからフォーカスを移せるが、Tab では止まらない
  const RESULT = '      <div class="px-6 pb-4"><p id="result" tabindex="-1">3 件を削除しました。</p></div>';

  test('Tab で止まらない要素（tabindex="-1"）が最後にあり、そこにフォーカスがあるときも、Tab で外へ出ない', async ({
    page,
  }) => {
    await openSample(page, modalDoc, { html: footerless(RESULT) });

    await openConfirm(page);
    await addLateButton(page);
    await page.locator("#result").focus();
    expect(await tabThrough(page, 1)).toEqual(["閉じる"]);
  });

  test("対照: 文書の順で比べないと、最後の要素より後ろにあるフォーカスが、Tab で外へ出る", async ({ page }) => {
    const script = replaceOnce(modalScript, AFTER_LAST, "");
    await openSample(page, modalDoc, { html: footerless(RESULT), scripts: [script] });

    await openConfirm(page);
    await addLateButton(page);
    await page.locator("#result").focus();
    expect(await tabThrough(page, 1)).toEqual(["late"]);
  });

  /** 確認ダイアログを開き、見出し（最初のボタンより前）を、スクリプトからフォーカスできるようにして、フォーカスを移す */
  const focusTitle = async (page: Page): Promise<void> => {
    await openConfirm(page);
    await addLateButton(page, true);
    await page.locator("#modal-title").evaluate((title: HTMLElement) => {
      title.tabIndex = -1;
      title.focus();
    });
    await expect(page.locator("#modal-title")).toBeFocused();
  };

  test("最初の要素より前にフォーカスがあるときも、Shift+Tab で外へ出ない", async ({ page }) => {
    await openSample(page, modalDoc);

    await focusTitle(page);
    expect(await tabThrough(page, 1, true)).toEqual(["削除する"]);
  });

  test("対照: 文書の順で比べないと、最初の要素より前にあるフォーカスが、Shift+Tab で外へ出る", async ({ page }) => {
    const script = replaceOnce(modalScript, BEFORE_FIRST, "");
    await openSample(page, modalDoc, { scripts: [script] });

    await focusTitle(page);
    expect(await tabThrough(page, 1, true)).toEqual(["late"]);
  });

  // 箱の最後に置く、それだけでスクロールする本文。中に操作できる要素が無いので、tabindex="0" で Tab が止まるようにする（§6-4 の注記）
  const TERMS = [
    '      <div class="px-6 pb-4">',
    '        <div id="terms" role="region" aria-label="利用規約" tabindex="0" class="max-h-24 overflow-y-auto text-sm text-slate-700">',
    ...Array.from({ length: 30 }, (_, i) => `          <p>利用規約の ${i + 1} 行目。</p>`),
    "        </div>",
    "      </div>",
  ].join("\n");
  const termsScrollTop = (page: Page): Promise<number> => page.locator("#terms").evaluate((el) => el.scrollTop);

  test('最後が、スクロールする本文（tabindex="0"）のモーダルでは、Tab で本文に届き、矢印キーでスクロールできる', async ({
    page,
  }) => {
    const errors = await openSample(page, modalDoc, { html: footerless(TERMS) });

    await openConfirm(page);
    expect(await tabThrough(page, 1)).toEqual(["terms"]);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => termsScrollTop(page)).toBeGreaterThan(0);
    expect(await tabThrough(page, 2)).toEqual(["閉じる", "terms"]);
    expect(await tabThrough(page, 1, true)).toEqual(["閉じる"]);
    expect(errors).toEqual([]);
  });

  test("対照: tabindex を付けた要素を数えないと、スクロールする本文に Tab で届かない", async ({ page }) => {
    const script = replaceOnce(modalScript, ", [tabindex]'", "'");
    await openSample(page, modalDoc, { html: footerless(TERMS), scripts: [script] });

    await openConfirm(page);
    expect(await tabThrough(page, 2)).toEqual(["閉じる", "閉じる"]);
  });
});
