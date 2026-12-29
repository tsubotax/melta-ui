import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { codeBlocks } from "../scripts/design/doc-code-blocks.js";
import { requireClassValue } from "../src/utils/class-value.js";
import { classesIn, createTailwind4Compiler } from "./support/tailwind4-compile.js";

const read = (path: string) => readFileSync(path, "utf-8");
const button = JSON.parse(read("design/contracts/components/button.contract.json"));

function fromContract(name: string) {
  const cls = requireClassValue(button.variants[name], `button.variants.${name}`);
  return `<button type="button" class="${cls}">操作</button>`;
}

async function render(page: Page, html: string) {
  const compiler = await createTailwind4Compiler(read("web/theme.css"));
  const css = compiler.build(classesIn(html));
  // 操作直後に遷移途中の色を拾わないようにする。
  await page.setContent(`<!doctype html><style>${css}button { transition: none }</style><main style="padding:32px">${html}</main>`);
}

function colors(el: Locator) {
  return el.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.color, style.backgroundColor];
  });
}

for (const hasTouch of [false, true]) {
  test.describe(hasTouch ? "ホバーなし" : "ホバーあり", () => {
    test.use({ hasTouch });

    test("brand-outline の契約と見本は押下中に背景100と文字600を組み合わせる", async ({ page }) => {
      await render(page, button.htmlSample["brand-outline"] + fromContract("brand-outline"));
      expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(!hasTouch);
      const normal = ["rgb(43, 112, 239)", "rgb(255, 255, 255)"];
      const hover = ["rgb(34, 80, 223)", "rgb(240, 245, 255)"];
      const buttons = page.getByRole("button");
      await expect(buttons).toHaveCount(2);
      for (const el of await buttons.all()) {
        expect(await colors(el)).toEqual(normal);
        // 同じ操作で :active を作り、ホバーのメディア条件だけを切り替える。
        await el.hover();
        expect(await colors(el)).toEqual(hasTouch ? normal : hover);
        await page.mouse.down();
        try {
          expect(await el.evaluate(node => node.matches(":active"))).toBe(true);
          expect(await colors(el)).toEqual(["rgb(34, 80, 223)", "rgb(221, 232, 255)"]);
        } finally {
          await page.mouse.up();
        }
        expect(await colors(el)).toEqual(hasTouch ? normal : hover);
      }
    });
  });
}

test("Subtle は本文色に追従し、ホバー時は淡い背景に濃い文字を保つ", async ({ page }) => {
  await render(page, fromContract("subtle"));
  const el = page.getByRole("button");
  expect(await colors(el)).toEqual(["rgb(61, 75, 95)", "rgba(0, 0, 0, 0)"]);
  await page.addStyleTag({ content: ":root { --color-body: #eee } body { background: #222 }" });
  expect(await colors(el)).toEqual(["rgb(238, 238, 238)", "rgba(0, 0, 0, 0)"]);
  await el.hover();
  expect(await colors(el)).toEqual(["rgb(51, 65, 85)", "rgb(249, 250, 251)"]);
});

test("Radio の任意CSSはフォーカス時の輪に通常は主色、エラー時は赤を使う", async ({ page }) => {
  const css = codeBlocks(read("components/radio.md")).filter(b => b.lang === "css").map(b => b.code).join("\n");
  await page.setContent(`<!doctype html><style>${css}</style><input type="radio" aria-invalid="true"><input type="radio">`);
  for (const [i, rgb] of ["220, 38, 38", "43, 112, 239"].entries()) {
    const el = page.getByRole("radio").nth(i);
    await expect(el).toHaveCSS("box-shadow", "none");
    await el.focus();
    expect(await el.evaluate(node => getComputedStyle(node).boxShadow)).toBe(`rgba(${rgb}, 0.3) 0px 0px 0px 2px`);
  }
});
