/**
 * テスト用: Tailwind CSS 4 の本体で CSS をビルドする道具。
 *
 * `@import "tailwindcss";` を node_modules の実体に解決して、エントリ CSS を
 * コンパイルする（Tailwind の CLI / Vite プラグインと同じ役目）。
 * tailwind4-theme.spec.ts と tailwind4-theme-browser.spec.ts が使う。
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { compile } from "tailwindcss";

const tailwindDir = dirname(createRequire(resolve("package.json")).resolve("tailwindcss/package.json"));

async function loadStylesheet(id: string, base: string) {
  const path =
    id === "tailwindcss"
      ? join(tailwindDir, "index.css")
      : id.startsWith("tailwindcss/")
        ? join(tailwindDir, id.slice("tailwindcss/".length))
        : resolve(base, id);
  return { path, base: dirname(path), content: readFileSync(path, "utf-8") };
}

/**
 * エントリ CSS（`@import "tailwindcss";` + theme）のコンパイラを返す。
 * theme が null なら、Tailwind CSS 4 の既定だけ。
 * `build(classes)` は呼ぶたびに class を足し込み、それまでの分を含む CSS を返す。
 */
export async function createTailwind4Compiler(
  theme: string | null
): Promise<{ build(candidates: string[]): string }> {
  return compile(`@import "tailwindcss";\n${theme ?? ""}`, { base: resolve("."), loadStylesheet });
}

/** 同梱の Tailwind CSS 4 が持つ既定のテーマ（`--color-*` などの定義）の CSS */
export function tailwind4DefaultTheme(): string {
  return readFileSync(join(tailwindDir, "theme.css"), "utf-8");
}

/** HTML に書かれた class 属性の値を、class の一覧にする */
export function classesIn(html: string): string[] {
  const classes = new Set<string>();
  for (const m of html.matchAll(/class="([^"]*)"/g)) {
    for (const cls of m[1].split(/\s+/).filter(Boolean)) classes.add(cls);
  }
  return [...classes];
}
