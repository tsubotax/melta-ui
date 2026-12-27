/**
 * doc-code-blocks.ts — Markdown のコードブロックを読む。
 *
 * 文書の見本を契約へ写す export-samples.ts と、文書の見本を確かめるテスト（tests/support/doc-samples.ts など）が使う。
 */

export interface CodeBlock {
  /** ``` の後ろに書かれた言語（無ければ空文字） */
  lang: string;
  /** ``` の後ろに書かれた文字列の全体。```html contract=basic なら "html contract=basic" */
  info: string;
  code: string;
  /** コードブロックが始まる行（1 始まり） */
  line: number;
}

/** Markdown のコードブロックを、書かれた順に返す。箇条書きの中などに、字下げして書いたものも読む */
export function codeBlocks(markdown: string): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  let open: { fence: string; info: string; line: number; body: string[] } | null = null;
  markdown.split(/\r?\n/).forEach((text, index) => {
    if (!open) {
      const start = /^\s*(`{3,})([^`]*)$/.exec(text);
      if (start) open = { fence: start[1], info: start[2].trim(), line: index + 1, body: [] };
      return;
    }
    const end = /^\s*(`{3,})\s*$/.exec(text);
    if (end && end[1].length >= open.fence.length) {
      // 言語は ``` の直後の 1 語。そのあとに情報（title や :ファイル名）が付いていても、同じ言語として読む
      const lang = /^[^\s:]*/.exec(open.info)![0].toLowerCase();
      blocks.push({ lang, info: open.info, code: open.body.join("\n"), line: open.line });
      open = null;
      return;
    }
    open.body.push(text);
  });
  if (open) throw new Error(`コードブロックが閉じていません（${(open as { line: number }).line} 行目から）`);
  return blocks;
}
