import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { codeBlocks } from "../scripts/design/doc-code-blocks.js";
import { requireClassValue } from "../src/utils/class-value.js";
import { classesIn, createTailwind4Compiler } from "./support/tailwind4-compile.js";

const read = (path: string) => readFileSync(path, "utf-8");
const { semantic, status } = JSON.parse(read("design/contracts/tokens.json")).color;
const selectors = "input:not([type]), input[type=text], input[type=email], input[type=password], textarea, select";

// 各状態のクラスだけで欄を組み立てる。文書の見本やほかの状態から色を補わない。
const fields: string[] = [];
for (const id of ["textfield", "select"]) {
  const { variants } = JSON.parse(read(`design/contracts/components/${id}.contract.json`));
  for (const [name, variant] of Object.entries(variants)) {
    const cls = requireClassValue(variant, `${id}.variants.${name}`);
    const attrs = `id="${id}-${name}" class="${cls}" ${name === "disabled" ? "disabled" : ""}`;
    fields.push(id === "select"
      ? `<select ${attrs}><option>選択肢</option></select>`
      : `<input ${attrs} placeholder="入力例">`);
  }

  test(`${id} の契約は、背景と枠の参照先に合う色を使う`, () => {
    for (const name of id === "textfield" ? ["default", "error", "success"] : ["default", "error"]) {
      const variant = variants[name];
      const classes = requireClassValue(variant, `${id}.${name}`).split(/\s+/);
      expect.soft(variant.tokenRefs.bg, name).toBe("color.semantic.light.input-bg");
      expect.soft(classes, name).toContain(semantic.light["input-bg"].tailwind);
      if (name === "default") continue;
      const role = name === "error" ? "danger" : "success";
      expect.soft(variant.tokenRefs.border).toBe(`color.status.${role}.base`);
      expect.soft(classes).toContain(`border-${status[role].base.tailwind}`);
    }
  });
}

function samples(path: string): string {
  return codeBlocks(read(path)).filter(b => b.lang === "html").map(b => b.code).join("\n");
}

for (const [source, html, minimum, errors, successes] of [
  ["契約のクラス", fields.join("\n"), 7, 2, 1],
  ["Textfield の見本", samples("components/textfield.md"), 7, 1, 1],
  ["Select の見本", samples("components/select.md"), 5, 1, 0],
  ["フォームの見本", samples("patterns/form.md"), 13, 1, 0],
  ["画面幅で並びが変わる見本", samples("patterns/responsive.md"), 2, 0, 0],
] as const) {
  test(`${source}で作った欄の配色は、親の背景や文字色に左右されない`, async ({ page }) => {
    const compiler = await createTailwind4Compiler(read("web/theme.css"));
    const css = compiler.build(classesIn(html));
    // CSS を先に置き、transition-colors の途中の色を測らない。
    await page.setContent(`<!doctype html><style>${css}</style><main style="background:#f3f4f6;color:#a21caf">${html}</main>`);
    const controls = page.locator(selectors);
    for (const field of await controls.all()) {
      const { id, disabled, bg, text, placeholder } = await field.evaluate(el => ({
        id: el.id || el.outerHTML,
        disabled: el.matches(":disabled"),
        bg: getComputedStyle(el).backgroundColor,
        text: getComputedStyle(el).color,
        placeholder: el.hasAttribute("placeholder") ? getComputedStyle(el, "::placeholder").color : null,
      }));
      expect.soft(bg, id).toBe(disabled ? "rgb(248, 250, 252)" : "rgb(255, 255, 255)");
      expect.soft(text, id).toBe(disabled ? "rgb(148, 163, 184)" : "rgb(15, 23, 42)");
      if (!disabled && placeholder !== null) expect.soft(placeholder, id).toBe("rgb(100, 116, 139)");
    }
    expect(await controls.count()).toBeGreaterThanOrEqual(minimum);

    const valid = controls.and(page.locator("#textfield-success, #field-success"));
    const invalid = controls.and(page.locator('#textfield-error, #select-error, [aria-invalid="true"]'));
    expect(await valid.count()).toBeGreaterThanOrEqual(successes);
    expect(await invalid.count()).toBeGreaterThanOrEqual(errors);
    for (const field of await valid.all()) {
      await expect(field).toHaveCSS("border-top-color", "rgb(5, 150, 105)");
    }
    for (const field of await invalid.all()) {
      await expect(field).toHaveClass(/(?:^|\s)focus:ring-red-600\/50(?:\s|$)/);
      await expect(field).toHaveCSS("border-top-color", "rgb(220, 38, 38)");
      await expect(field).toHaveCSS("box-shadow", "none");
      await field.focus();
      await expect(field).toHaveCSS("box-shadow", /0px 0px 0px 2px/);
      await page.keyboard.press("Tab");
      await expect(field).toHaveCSS("box-shadow", "none");
    }
  });
}
