/**
 * 契約の見本（htmlSample）を 1 つずつ、それだけのページで開いて、ボタンを全部押す検査。
 *
 * AI は、契約の見本を 1 つだけ写して使う。文書のほかのコードブロックに頼る見本は、写した先で動かない。
 * 文書の見本をまとめて開く sample-handlers-browser.spec.ts では、その抜けが見えない。
 * それぞれの部品の細かい動きは、文書の見本の検査が見る。ここでは、エラーが出ないことだけを見る。
 *
 * 呼ぶ関数・指す id・class の CSS がそろっているかは、ブラウザを使わない contract-samples.spec.ts が見る。
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { contractSamples } from "./support/contract-samples.js";
import { replaceOnce } from "./support/doc-samples.js";
import { openSample } from "./support/sample-page.js";

/** 見本を 1 つだけ開き、ボタンを全部押したときのエラー */
async function errorsAfterPressingAll(page: Page, html: string): Promise<string[]> {
  const errors = await openSample(page, { html: [], blockScripts: [], css: [] }, { html: [html] });
  await page.evaluate(async () => {
    // 押したことで増えたボタン（カレンダーの日付など）は、押さない
    for (const button of document.querySelectorAll("button")) button.click();
    // 押したあとに動くタイマー（フェードが終わったら消す、など）まで待つ
    await new Promise((done) => setTimeout(done, 100));
  });
  return errors;
}

test.describe("契約の見本: 1 つだけのページで動く", () => {
  const samples = contractSamples();

  test("検査の対象になる見本がある", () => {
    expect(samples.length).toBeGreaterThanOrEqual(36);
  });

  for (const { name, html } of samples) {
    test(`${name}: ボタンを全部押しても、エラーが出ない`, async ({ page }) => {
      expect(await errorsAfterPressingAll(page, html)).toEqual([]);
    });
  }

  test("対照: トーストの型（<template>）を写し忘れると、エラーになる", async ({ page }) => {
    const toast = samples.find(({ name }) => name === "toast")!.html;
    const errors = await errorsAfterPressingAll(page, replaceOnce(toast, '<template id="toast-success">', "<template>"));
    expect(errors).not.toEqual([]);
  });
});

test.describe("Modal の契約の class（variants）だけを使って、自分で組んだ箱", () => {
  const variants: Record<string, { tailwind: string }> = JSON.parse(
    readFileSync("design/contracts/components/modal.contract.json", "utf-8")
  ).variants;
  const FRAME = variants.confirmation.tailwind;
  const VIEWPORT = { width: 1000, height: 400 };

  /** 高さ height の箱を枠に入れて、いちばん上と、いちばん下までスクロールしたときの位置を測る */
  async function measure(page: Page, frame: string, height: number, viewport = VIEWPORT) {
    const html = `<div id="frame" class="${frame}"><div id="box" class="bg-white w-96 mx-4"><div style="height: ${height}px"></div></div></div>`;
    await openSample(page, { html: [], blockScripts: [], css: [] }, { html: [html], viewport });
    return page.evaluate(() => {
      const frameEl = document.getElementById("frame")!;
      const rect = () => document.getElementById("box")!.getBoundingClientRect();
      const { top, bottom, left, right } = rect();
      frameEl.scrollTop = frameEl.scrollHeight;
      return {
        spaceAbove: Math.round(top),
        spaceBelow: Math.round(innerHeight - bottom),
        spaceLeft: Math.round(left),
        spaceRight: Math.round(innerWidth - right),
        bottomAfterScroll: Math.round(innerHeight - rect().bottom),
      };
    });
  }

  test("種類が違っても、枠の class は同じ", () => {
    expect(Object.values(variants).map(({ tailwind }) => tailwind)).toEqual([FRAME, FRAME, FRAME]);
  });

  test("箱が画面の中央に来る", async ({ page }) => {
    const { spaceAbove, spaceBelow, spaceLeft, spaceRight } = await measure(page, FRAME, 200);
    expect([spaceAbove, spaceLeft]).toEqual([spaceBelow, spaceRight]);
    expect(spaceAbove).toBe(100);
  });

  test("箱より狭い画面では、箱に付けた左右の余白を残して縮む", async ({ page }) => {
    const { spaceLeft, spaceRight } = await measure(page, FRAME, 200, { width: 320, height: 400 });
    expect([spaceLeft, spaceRight]).toEqual([16, 16]);
  });

  test("画面より高い箱は、上から始まり、下まで届く", async ({ page }) => {
    const { spaceAbove, bottomAfterScroll } = await measure(page, FRAME, 1000);
    expect([spaceAbove, bottomAfterScroll]).toEqual([0, 0]);
  });

  test("対照: items-center で中央に置くと、画面より高い箱の上が切れて届かない", async ({ page }) => {
    const { spaceAbove } = await measure(page, "fixed inset-0 flex items-center justify-center z-50", 1000);
    expect(spaceAbove).toBe(-300);
  });
});
