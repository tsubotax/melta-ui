/**
 * サイドバーの見本（components/sidebar.md §6-3・§6-4）の検査。ブラウザは使わない。
 *
 * この見本は AI が写して使う。HTML と JavaScript が別のコードブロックにあるので、
 * 片方だけを直すと「ボタンを押しても開かない」「無い id を探して止まる」といった食い違いが残る。
 * ここでは、見本に書かれたままの HTML と JavaScript を突き合わせる。
 *
 * 見ていること:
 * - onclick が呼ぶ関数は、すべて JavaScript に定義がある
 * - 開くボタン・閉じるボタン・オーバーレイが、開閉の関数を呼ぶ
 * - JavaScript が探す id は、HTML に 1 つずつある
 * - 閉じた状態で始まる（Drawer は inert・画面の外・影なし）
 * - Drawer はダイアログとして名前を持つ
 * - Drawer・オーバーレイ・モバイルヘッダーが隠れる幅と、固定サイドバーが出る幅が同じ
 * - 出し分けを書いた文書（DESIGN.md・patterns/responsive.md）が、見本と同じ幅を指す
 *
 * 実ブラウザでの動き（Tab の回り方、開閉、画面の幅が変わったとき）は sidebar-drawer-browser.spec.ts。
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { expect, test } from "@playwright/test";
import { parse, type HTMLElement } from "node-html-parser";
import { readSidebarSample } from "./support/sidebar-sample.js";

const sample = readSidebarSample();
const root = parse(sample.html);

/** 見本に 1 つだけあるはずの要素 */
function one(selector: string): HTMLElement {
  const found = root.querySelectorAll(selector);
  expect(found, `${selector} は見本に 1 つだけある`).toHaveLength(1);
  return found[0];
}

function classes(el: HTMLElement): string[] {
  return (el.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
}

/** onclick に書かれた関数の名前 */
function calls(el: HTMLElement): string[] {
  return [...(el.getAttribute("onclick") ?? "").matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[1]);
}

/** その幅から隠す指定（lg:hidden なら lg） */
function hiddenFrom(el: HTMLElement): string[] {
  return classes(el)
    .filter((c) => /^[a-z0-9]+:hidden$/.test(c))
    .map((c) => c.split(":")[0]);
}

/** 見本の JavaScript を空の document で読み込み、定義された名前を返す */
function loadScript(): Record<string, unknown> {
  const noop = (): void => {};
  const context = vm.createContext({
    document: { addEventListener: noop, getElementById: () => null },
    window: { addEventListener: noop },
  });
  new vm.Script(sample.script).runInContext(context);
  return context;
}

test.describe("サイドバーの見本: HTML と JavaScript の配線", () => {
  test("onclick が呼ぶ関数は、すべて JavaScript に定義がある", () => {
    const defined = loadScript();
    const called = new Set(root.querySelectorAll("[onclick]").flatMap(calls));
    expect([...called].sort()).toEqual(["closeSidebarDrawer", "openSidebarDrawer"]);
    for (const name of called) expect(typeof defined[name], `${name} の定義`).toBe("function");
  });

  test("メニューを開くボタン自身が Drawer を開き、Drawer を指している", () => {
    const trigger = one("#sidebar-trigger");
    expect(trigger.tagName).toBe("BUTTON");
    expect(calls(trigger)).toEqual(["openSidebarDrawer"]);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    const drawer = one(`#${trigger.getAttribute("aria-controls")}`);
    expect(drawer.getAttribute("role")).toBe("dialog");
    expect(drawer.getAttribute("aria-modal")).toBe("true");
    // 読み上げで「何のダイアログか」が伝わるように、名前を持つ
    const labelledBy = drawer.getAttribute("aria-labelledby");
    const name = labelledBy ? one(`#${labelledBy}`).text : drawer.getAttribute("aria-label");
    expect((name ?? "").trim(), "Drawer の名前（aria-label か aria-labelledby）").not.toBe("");
  });

  test("閉じるボタンとオーバーレイが Drawer を閉じる", () => {
    const closeButtons = one("#sidebar-drawer")
      .querySelectorAll("button")
      .filter((button) => calls(button).includes("closeSidebarDrawer"));
    expect(closeButtons).toHaveLength(1);
    expect(closeButtons[0].getAttribute("aria-label")).toBeTruthy();

    expect(calls(one("#sidebar-overlay"))).toEqual(["closeSidebarDrawer"]);
  });

  test("JavaScript が探す id は、HTML に 1 つずつある", () => {
    const ids = new Set(
      [...sample.script.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1])
    );
    expect([...ids].sort()).toEqual([
      "sidebar-background",
      "sidebar-drawer",
      "sidebar-overlay",
      "sidebar-trigger",
    ]);
    for (const id of ids) one(`#${id}`);
  });

  test("閉じた状態で始まる: Drawer は inert・画面の外・影なし、オーバーレイは隠れている", () => {
    const drawer = one("#sidebar-drawer");
    expect(drawer.hasAttribute("inert")).toBe(true);
    expect(classes(drawer)).toContain("-translate-x-full");
    // 影は開いている間だけ JavaScript が付ける（閉じた Drawer の影が画面の端に漏れない）
    expect(classes(drawer)).not.toContain("shadow-xl");
    expect(sample.script).toContain("classList.add('shadow-xl')");

    expect(classes(one("#sidebar-overlay"))).toContain("hidden");
    expect(one("#sidebar-background").hasAttribute("inert")).toBe(false);
  });

  test("Drawer・オーバーレイ・モバイルヘッダーは同じ幅で隠れ、固定サイドバーはその幅から出る", () => {
    const breakpoint = hiddenFrom(one("#sidebar-drawer"));
    expect(breakpoint).toHaveLength(1);
    expect(hiddenFrom(one("#sidebar-overlay"))).toEqual(breakpoint);
    // モバイルヘッダーは、メニューを開くボタンの親
    expect(hiddenFrom(one("#sidebar-trigger").parentNode)).toEqual(breakpoint);

    const fixed = root.querySelectorAll("aside").filter((aside) => aside.id !== "sidebar-drawer");
    expect(fixed).toHaveLength(1);
    expect(classes(fixed[0])).toContain("hidden");
    expect(classes(fixed[0])).toContain(`${breakpoint[0]}:flex`);
  });
});

test.describe("サイドバーの出し分け: 文書が見本と同じ幅を指す", () => {
  /** 見本が Drawer を隠し始める幅（lg:hidden なら lg） */
  const sampleBreakpoint = (): string => hiddenFrom(one("#sidebar-drawer"))[0];

  test("DESIGN.md の Quick Reference が、見本と同じ幅で Drawer にたたむと書いている", () => {
    const breakpoint = sampleBreakpoint();
    const lines = readFileSync(resolve("DESIGN.md"), "utf-8")
      .split("\n")
      .filter((line) => line.startsWith("サイドバーの出し方"));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(`${breakpoint} 以上は固定表示`);
    expect(lines[0]).toContain(`${breakpoint} 未満は`);
    expect(lines[0]).toContain("Drawer");
    expect(lines[0]).toContain("inert");
    expect(lines[0]).toContain("components/sidebar.md §6-3・§6-4");
  });

  test("patterns/responsive.md §3 の表が、見本と同じ出し分けを書いている", () => {
    // 表は Mobile / Tablet（md:）/ Desktop（lg:）の 3 行。見本の境目が lg なので、Tablet の行は Drawer になる
    expect(sampleBreakpoint()).toBe("lg");

    const responsive = readFileSync(resolve("patterns/responsive.md"), "utf-8");
    const start = responsive.indexOf("### サイドバー + メインコンテンツ");
    expect(start).toBeGreaterThan(0);
    const rows = responsive
      .slice(start, responsive.indexOf("\n### ", start + 1))
      .split("\n")
      .filter((line) => line.startsWith("| "))
      .map((line) => line.split("|").map((cell) => cell.trim()));
    const sidebarAt = (screen: string): string | undefined =>
      rows.find((cells) => cells[1].startsWith(screen))?.[2];

    expect(sidebarAt("Mobile")).toContain("Drawer");
    expect(sidebarAt("Tablet (`md:`)")).toContain("Drawer");
    expect(sidebarAt("Desktop (`lg:`)")).toContain("固定表示");
  });
});
