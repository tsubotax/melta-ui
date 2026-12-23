import { readFileSync, realpathSync } from "node:fs";
import { parseArgs } from "node:util";
import { lintCssTokens } from "../web/css-tokens.js";

function readCss(file: string) {
  if (!/\.css$/i.test(file)) throw new Error(`CSSファイルを指定してください: ${file}`);
  return { file: realpathSync(file), css: readFileSync(file, "utf8") };
}

/** 既存のマークアップ検査と混在させず、入力一式が明示されたときだけ動かす。 */
export function runCssLint(args: string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        theme: { type: "string", multiple: true },
        external: { type: "string", multiple: true },
      },
    });
    const { violations } = lintCssTokens({
      themes: values.theme?.map(readCss),
      components: positionals.map(readCss),
      externals: values.external,
    });
    for (const v of violations) {
      const reason = v.kind === "undefined" ? "未定義のCSS変数" : "トークンで指定してください";
      console.error(`${v.file}:${v.line}:${v.column}: ${v.property} ${reason} (${v.token})`);
    }
    console.log(`部品CSS ${positionals.length} ファイル / 違反 ${violations.length} 件`);
    return violations.length ? 1 : 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error("usage: melta-lint --css [--theme theme.css] [--external=--name] component.css ...");
    return 2;
  }
}
