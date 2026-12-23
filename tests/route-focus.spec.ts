import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import ts from "typescript";
import { routeOriginFromClick, type focusRouteStart } from "../src/web/route-focus.js";

declare global {
  interface Window {
    move(id: string, options?: Parameters<typeof focusRouteStart>[1]): boolean;
  }
}

// CI では dist を作る前にもテストする。ブラウザには配布する関数そのものを読み込む。
const moduleSource = ts.transpileModule(readFileSync("src/web/route-focus.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;

async function setup(page: Page) {
  await page.setContent(`
    <style>
      :focus-visible { outline: 2px solid blue; }
      main { padding: 1rem; }
      @layer app {
        .route-start { position: relative; padding-inline-start: .75rem; }
        nav.route-start { position: sticky; top: 0; }
      }
    </style>
    <a href="#title" id="skip">本文へ移動</a>
    <button id="show">記事</button>
    <main>
      <h1 id="title" class="route-start" tabindex="-1">記事の見出し</h1>
      <a href="#plan" id="next">購読</a>
      <nav id="plan" class="route-start" aria-label="購読" tabindex="-1"><a href="#back" id="back">記事へ戻る</a></nav>
      <input id="field" aria-label="メール">
      <button id="open">詳細</button>
      <dialog><button id="close">閉じる</button></dialog>
    </main>
  `);
  await page.addStyleTag({ path: "web/route-focus.css" });
  await page.addScriptTag({ type: "module", content: moduleSource + `
    const byId = id => document.getElementById(id);
    for (const [link, start] of [["show", "title"], ["skip", "title"], ["next", "plan"]]) {
      byId(link).onclick = event => {
        event.preventDefault();
        focusRouteStart(byId(start), { origin: routeOriginFromClick(event) });
      };
    }
    byId("open").onclick = () => document.querySelector("dialog").showModal();
    byId("close").onclick = () => document.querySelector("dialog").close();
    window.move = (id, options) => focusRouteStart(byId(id), options);
  ` });
  await page.waitForFunction(() => "move" in window);
}

async function expectStart(page: Page, id: string, keyboard: boolean) {
  const target = page.locator("#" + id);
  await expect(target).toBeFocused();
  await expect(page.locator("main")).not.toHaveAttribute("tabindex");
  await expect(target).toHaveCSS("outline-style", "none");
  const marker = await target.evaluate(el => {
    const s = getComputedStyle(el, "::before");
    return s.content !== "none" && s.borderInlineStartStyle === "solid" &&
      Number.parseFloat(s.borderInlineStartWidth) > 0;
  });
  expect(marker).toBe(keyboard);
}

test("リンクのEnterはクリック回数にかかわらずキーボードと判定し、合成イベントは自動に任せる", () => {
  const origin = (detail: number, pointerType?: string, isTrusted = true) =>
    routeOriginFromClick({ detail, isTrusted, ...(pointerType === undefined ? {} : { pointerType }) } as MouseEvent);
  expect(origin(1, "")).toBe("keyboard");
  expect(origin(1, "touch")).toBe("pointer");
  expect(origin(0, "pen")).toBe("pointer");
  expect(origin(1)).toBe("pointer");
  expect(origin(0)).toBe("keyboard");
  expect(origin(1, "mouse", false)).toBe("auto");
});

test.beforeEach(async ({ page }) => setup(page));

test("初回クリック後のShiftでは目印が出ず、Tabで最初のリンクの枠が見える", async ({ page, browserName }) => {
  // macOS WebKit では標準ページでもリンクを含めた移動は Option + Tab。
  const nextLink = browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  await expect(page.locator("#title")).not.toBeFocused();
  await page.locator("#show").click();
  await expectStart(page, "title", false);
  await page.keyboard.press("Shift");
  await expectStart(page, "title", false);
  await page.keyboard.press(nextLink);
  await expect(page.locator("#next")).toBeFocused();
  await expect(page.locator("#next")).toHaveCSS("outline-style", "solid");
  await expect(page.locator("#title")).not.toHaveAttribute("data-melta-route-focus");
  await page.keyboard.press("Enter");
  await expectStart(page, "plan", true);
  await expect(page.locator("#plan")).toHaveCSS("position", "sticky");
  await page.keyboard.press(nextLink);
  await expect(page.locator("#back")).toBeFocused();
  await expect(page.locator("#back")).toHaveCSS("outline-style", "solid");
});

test("スキップリンク・キーボード・強制カラーでも移動先と操作部品を示す", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.locator("#show").click();
  await page.locator("#skip").focus();
  await page.keyboard.press("Enter");
  await expectStart(page, "title", true);
  await page.locator("#field").focus();
  await expect(page.locator("#field")).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#close")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#open")).toBeFocused();
  await expect(page.locator("#open")).toHaveCSS("outline-style", "solid");
});

test("狭い画面で大きな見出しに戻ってもキーボードの目印が画面内に収まる", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.addStyleTag({ content: "body { margin: 0 } main { padding: 0 } h1 { font-size: 3rem; overflow: hidden }" });
  await page.locator("#show").focus();
  await page.keyboard.press("Enter");
  await expectStart(page, "title", true);
  const line = await page.locator("#title").evaluate(el => {
    const marker = getComputedStyle(el, "::before");
    const start = parseFloat(marker.insetInlineStart);
    const end = start + parseFloat(marker.borderInlineStartWidth);
    return {
      start, end, textStart: parseFloat(getComputedStyle(el).paddingInlineStart),
      height: parseFloat(marker.height), targetHeight: el.getBoundingClientRect().height,
    };
  });
  expect(line.start).toBeGreaterThanOrEqual(0);
  expect(line.end).toBeLessThan(line.textStart);
  expect(line.height).toBeGreaterThan(0);
  expect(line.height).toBeLessThanOrEqual(line.targetHeight);
});

test("配置指定がない見出しでは画面全体に縦線を描かず見出しの内側に枠を出す", async ({ page }) => {
  const title = page.locator("#title");
  await title.evaluate(el => el.classList.remove("route-start"));
  await page.locator("#show").click();
  await page.keyboard.press("Shift");
  await expectStart(page, "title", false);
  await page.locator("#show").focus();
  await page.keyboard.press("Enter");
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS("outline-style", "solid");
  await expect(title).toHaveCSS("outline-width", "2px");
  await expect(title).toHaveCSS("outline-offset", "-2px");
  expect(await title.evaluate(el => getComputedStyle(el, "::before").content)).toBe("none");
  await page.evaluate(() => window.move("title", { origin: "auto" }));
  await expect(title).not.toHaveAttribute("data-melta-route-focus");
  await page.locator("#show").click();
  await expectStart(page, "title", false);
});

test("画面幅の変更で配置指定が外れても、見出しの目印は見出しの中に収まる", async ({ page }) => {
  await page.addStyleTag({ content: "@media (max-width: 640px) { .route-start { position: static } }" });
  const title = page.locator("#title");
  for (const origin of ["keyboard", "auto"] as const) {
    await page.setViewportSize({ width: 800, height: 720 });
    await page.locator("#show").focus();
    await page.keyboard.press("Enter");
    if (origin === "auto") await page.evaluate(() => window.move("title"));
    await expectStart(page, "title", true);
    await page.setViewportSize({ width: 390, height: 720 });
    await expect(title).toBeFocused();
    await expect(title).toHaveCSS("position", "static");
    await expect.poll(() => title.evaluate(el => {
      const mark = getComputedStyle(el, "::before");
      if (mark.content === "none") return getComputedStyle(el).outlineStyle !== "none";
      const height = parseFloat(mark.height);
      return height > 0 && height <= el.getBoundingClientRect().height;
    }), { timeout: 1200 }).toBe(true);
  }
});

test("履歴移動でスクロール位置を維持し、同じ見出しの入力方法を切り替えられる", async ({ page }) => {
  await page.evaluate(() => {
    document.body.style.height = "3000px";
    window.scrollTo(0, 700);
    window.move("title");
  });
  expect(await page.evaluate(() => scrollY)).toBe(700);
  await page.evaluate(() => window.move("title", { origin: "pointer" }));
  await expectStart(page, "title", false);
  await page.evaluate(() => window.move("title", { origin: "keyboard", preventScroll: false }));
  await expectStart(page, "title", true);
  await page.locator("#show").focus();
  await page.evaluate(() => window.move("title", { origin: "keyboard", preventScroll: false }));
  await expect(page.locator("#title")).toBeInViewport();
});

test("本文全体、操作部品、編集可能な見出しには適用しない", async ({ page }) => {
  await page.locator("#show").focus();
  const results = await page.evaluate(() => {
    const move = window.move;
    document.querySelector("main")!.id = "main";
    document.querySelector("main")!.tabIndex = -1;
    document.querySelector("h1")!.contentEditable = "true";
    document.querySelector("input")!.tabIndex = -1;
    return ["missing", "main", "field", "show", "title"].map(id => move(id, { origin: "pointer" }));
  });
  expect(results).toEqual([false, false, false, false, false]);
  await expect(page.locator("#show")).toBeFocused();
});

test("移動先をDOMから外して再利用しても、次のフォーカスに前回の起点を持ち越さない", async ({ page }) => {
  await page.locator("#show").click();
  await expectStart(page, "title", false);
  // ヘッドレス環境は全タブをアクティブにするため、ウィンドウ切替だけを模擬する。
  await page.evaluate(() => {
    const title = document.getElementById("title")!;
    Object.defineProperty(document, "hasFocus", { configurable: true, value: () => false });
    title.dispatchEvent(new FocusEvent("blur"));
    Reflect.deleteProperty(document, "hasFocus");
    window.dispatchEvent(new FocusEvent("focus"));
    title.dispatchEvent(new FocusEvent("focus"));
  });
  await page.keyboard.press("Shift");
  await expectStart(page, "title", false);
  await page.evaluate(() => {
    const title = document.getElementById("title")!;
    // ブラウザによっては削除時に blur が発火しない。
    title.addEventListener("blur", e => e.stopImmediatePropagation(), { capture: true, once: true });
    title.remove();
    document.querySelector("main")!.prepend(title);
  });
  await page.locator("#skip").focus();
  await page.keyboard.press("Tab");
  await page.locator("#title").focus();
  await expect(page.locator("#title")).not.toHaveAttribute("data-melta-route-focus");
  await expect(page.locator("#title")).toHaveCSS("outline-style", "solid");
});

for (const when of ["戻る前", "戻った後"] as const) {
  test(`タブに${when}に見出しが外れたら、移動元なしの再フォーカスに前の起点を残さない`, async ({ page }) => {
    await page.locator("#show").click();
    await expectStart(page, "title", false);
    // 起点が残っていなければ、この後の focus() でブラウザが枠を出す。
    await page.keyboard.press("Shift");
    await page.evaluate(async when => {
      const title = document.getElementById("title")!;
      const reattach = () => {
        // Firefox と WebKit 同様、取り外し時の blur がない場合にそろえる。
        title.addEventListener("blur", e => e.stopImmediatePropagation(), { capture: true, once: true });
        title.remove();
        document.querySelector("main")!.prepend(title);
      };
      Object.defineProperty(document, "hasFocus", { configurable: true, value: () => false });
      title.dispatchEvent(new FocusEvent("blur"));
      if (when === "戻る前") reattach();
      Reflect.deleteProperty(document, "hasFocus");
      window.dispatchEvent(new FocusEvent("focus"));
      if (when === "戻った後") {
        await new Promise(requestAnimationFrame);
        reattach();
      }
      // 「戻る前」で次の描画を待つと、別の後片付けが先に働き、外れたことを見落としても気づけない。
      title.focus();
    }, when);
    const title = page.locator("#title");
    await expect(title).toBeFocused();
    expect(await title.getAttribute("data-melta-route-focus")).toBeNull();
    await expect(title).toHaveCSS("outline-style", "solid");
  });
}

test("ほかのタブを見ている間に遷移が終わっても、戻った後のShiftで目印を出さない", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(document, "hasFocus", { configurable: true, value: () => false });
    window.move("title", { origin: "pointer" });
    Reflect.deleteProperty(document, "hasFocus");
    window.dispatchEvent(new FocusEvent("focus"));
    document.getElementById("title")!.dispatchEvent(new FocusEvent("focus"));
  });
  await page.keyboard.press("Shift");
  await expectStart(page, "title", false);
});

test("表示されない移動先やフォーカスを受け取れない要素には印を付けない", async ({ page }) => {
  await page.locator("#show").focus();
  const moved = await page.evaluate(() => {
    const title = document.getElementById("title")!;
    const nav = document.getElementById("plan")!;
    nav.removeAttribute("aria-label");
    const results = [window.move("plan")];
    // tabindex は外すとフォーカスできなくなるので最後に試す。
    for (const [attr, value] of [
      ["aria-hidden", "true"], ["inert", "true"], ["hidden", "true"], ["role", "button"], ["role", "navigation"],
      ["style", "display: none"], ["tabindex", "0"],
    ]) {
      title.setAttribute(attr, value);
      results.push(window.move("title"));
      title.removeAttribute(attr);
    }
    return results;
  });
  expect(moved).toEqual(Array(8).fill(false));
  await expect(page.locator("[data-melta-route-focus]")).toHaveCount(0);
  await expect(page.locator("#show")).toBeFocused();
});

test("要素本来の役割を明示した見出しと nav には移動できる", async ({ page }) => {
  await page.evaluate(() => {
    document.getElementById("title")!.setAttribute("role", "heading");
    document.getElementById("plan")!.setAttribute("role", "navigation");
  });
  for (const id of ["title", "plan"]) {
    expect(await page.evaluate(id => window.move(id, { origin: "keyboard" }), id)).toBe(true);
    await expectStart(page, id, true);
  }
});

test.describe("タッチ操作", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("タップした後にShiftを押しても見出しに線が残らない", async ({ page }) => {
    await page.locator("#show").tap();
    await page.keyboard.press("Shift");
    await expectStart(page, "title", false);
  });
});
