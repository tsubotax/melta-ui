/** MCP と llms.txt で、製品の部品を使う場面と設計文書を読む場面をそろえる。 */
export function uiReadingGuide(document: string): string {
  return `既存製品ではその製品の部品・見本・テーマを優先してください。新規設計や、合う部品がないとき、判断に迷うときは、${document}を参照してください。`;
}

/**
 * MCP 接続時にクライアントへ渡す、短い常駐ガイダンス。
 *
 * 詳細仕様を複製せず、DESIGN.md resource と既存 tools への導線だけを固定する。
 * vendor 先では serverName / uriScheme を差し替えて同じ engine を再利用できる。
 */
export function buildMcpInstructions(
  serverName = "melta-ui",
  uriScheme = "melta"
): string {
  return [
    `${serverName} は完成済み CSS コンポーネント集ではなく、UI の設計仕様と検査を提供します。`,
    uiReadingGuide(`リソース一覧にあれば ${uriScheme}://design-constitution（DESIGN.md）`),
    "値は製品の採用版を優先（contracts > DESIGN.md Quick Reference > prose docs）。版が異なるか不明なら、MCP の値で上書きせず確認してください。",
    "文書がなくても、値は get_token、部品は get_component、検索は search、文脈依存の規則は get_rules で確認できます。",
    "HTML / JSX / Vue の生成後は必ず check_html を実行し、error を修正して再検査してください。既存仕様と衝突したら勝手に変更せず、未解決として報告してください。",
    "check_html.passed は lint-clean draft / brand未承認。manual rules、ブランド、レイアウト、製品への適合は人が確認します。",
  ].join("\n");
}

export const MCP_INSTRUCTIONS = buildMcpInstructions();
