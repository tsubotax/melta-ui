<!-- sec: hero -->
# melta UI

[![Design System Check](https://github.com/tsubotax/melta-ui/actions/workflows/design-check.yml/badge.svg?branch=main)](https://github.com/tsubotax/melta-ui/actions/workflows/design-check.yml)

**AI 向けデザインガイドラインを、違反を止める実行可能な契約へ。**

> 🇬🇧 English: [README.en.md](./README.en.md) · Showcase: https://melta.tsubotax.com （ドキュメント・契約の正本はこのリポジトリ）

<!-- sec: lead -->
melta UI は、色や余白などの値、部品の仕様、HTML と Tailwind CSS の見本、生成したコードの検査ツールを提供します。Web の部品は製品側で実装します。

<!-- sec: quickstart -->
## 5 分クイックスタート

### 既存製品に画面を足す

近い画面を一つ選び、その製品の部品とテーマを再利用します。まずは AI に次のように頼めます。

> 設定画面のフォームを見本に、メールアドレス欄と保存ボタンを追加してください。既存の部品を使い、明暗両方のテーマで入力中とエラー時の表示、Tab キーの移動順を確認してください。

製品の検査を実行し、実際の画面で操作します。部品が足りないときや判断に迷うときは、採用版の仕様と設計文書を参照します。独自 CSS の製品では、色や余白の値と操作の考え方を取り入れ、スタイルは既存の CSS で指定します。MCP の登録やリポジトリの複製は任意です。

### 新しい Web 画面でボタンを試す

**値を調べる。** Node.js 22 以上のプロジェクトで、公開パッケージから小さいボタンの高さを取得します。

```bash
npm install melta-contracts
node -p "require('melta-contracts/components/button').sizes.small.height"
```

`32` と表示されます。取得できるのは設計値です。CSS は別途用意します。

**表示を確かめる。** 次は GitHub の main にあるテーマと見本を組み合わせる手順です。Tailwind CSS 4 を使うプロジェクトで試せます。

1. [テーマの CSS](https://github.com/tsubotax/melta-ui/blob/main/web/theme.css) をエントリ CSS と同じ場所に `melta-theme.css` として保存し、`@import "tailwindcss";` の直後に `@import "./melta-theme.css";` を追加します。公開済みの `melta-ds-mcp@1.10.0` には `theme.css` が含まれていません。
2. [サイズ別の完成例](https://github.com/tsubotax/melta-ui/blob/main/components/button.md#サイズバリエーション) の Small を、Tailwind が読み取る HTML にそのまま貼ります。標準サイズに小さいサイズの指定を足すと、高さが 40px のままになることがあります。
3. ブラウザの標準設定で、青いボタンの高さが 32px、押せる範囲が縦 44px あることを確認します。フォーム内では送信しない操作に `type="button"` を指定します。

### AI から仕様を調べて検査する（任意）

Claude Code で npm 版の MCP サーバーを使う例です。製品で採用版が決まっていれば、その版を指定してください。

```bash
claude mcp add melta-ui -- npx -y melta-ds-mcp
claude mcp list
```

接続後は、値を `get_token`、部品を `get_component` で調べられます。HTML・JSX・Vue の生成後は `check_html` で検査し、エラーを直して再検査します。合格しても寸法やテーマとの整合はブラウザで確認します。

main の接続案内は、既存製品では製品の部品と見本を優先します。npm の 1.10.0 は最初に設計文書を読むよう案内します。

<!-- sec: who -->
## 誰のためのものか

- AI と一緒に Web 画面を作る人は、必要な部品から使えます。React Native には [melta-app](https://github.com/tsubotax/melta-app) の実装があります。
- melta UI 本体を変更する人は、[開発と検証の手順](./CONTRIBUTING.md) を参照してください。

<!-- sec: proof -->
## Proof — 主張には検証経路をつける

- **107 禁止ルールのうち 49 / 107 を静的に自動検出**。残りも「なぜ自動検出しないか」を `automationStatus` で分類・可視化する（[rules.json](./design/contracts/rules.json) / 内訳は[制約と正直な範囲](#制約と正直な範囲)）
- **Playwright と axe-core** を CI で実行。2026年8月17日時点で 372 件。現在の件数は実行履歴を参照（[.github/workflows/design-check.yml](./.github/workflows/design-check.yml) / [実行履歴](https://github.com/tsubotax/melta-ui/actions/workflows/design-check.yml)）
- **5 種の代表的リセット CSS 環境で VRT 差分ピクセル 0**。pixelmatch の literal 比較で機械検証（[tests/reset-vrt.spec.ts](./tests/reset-vrt.spec.ts)、`npm run test:reset-vrt`）
- **npm 3 パッケージ + MCP Registry で配布**（[melta-contracts](https://www.npmjs.com/package/melta-contracts) / [melta-ds-mcp](https://www.npmjs.com/package/melta-ds-mcp) / [melta-app](https://www.npmjs.com/package/melta-app)、Registry ID `io.github.tsubotax/melta-ui`）
- **別リポジトリの React Native 実装が同じ契約を購読**し、契約の破壊的変更は APP 側が契約バージョンを取り込んだ時点で consumer テストが検出する（[melta-app](https://github.com/tsubotax/melta-app) / npm 公開版との互換は `npm run design:compat` が publish 前に検査）
- **外部プロジェクトで「AI が違反を書く → 即検出 → 自己修正」ループを実測**（2026-08、非公開 RN アプリへ npm 経由で導入。[melta-app README の成熟度・メンテナンス節](https://github.com/tsubotax/melta-app/blob/main/README.md#成熟度メンテナンス)）
- **drift 検査自身に負のテストがある**（わざと壊して発火することを固定：[tests/drift-heal.spec.ts](./tests/drift-heal.spec.ts)）

<!-- sec: ships -->
## 配布物 — いま install できるもの

| パッケージ | 役割 | 使い方 |
|---|---|---|
| [`melta-contracts`](https://www.npmjs.com/package/melta-contracts) | **契約データ**（tokens / rules / component contracts / recipes の JSON）。ビルド不要・フレームワーク非依存 | `npm install melta-contracts` |
| [`melta-ds-mcp`](https://www.npmjs.com/package/melta-ds-mcp) | **MCP サーバー + lint エンジン**（このリポジトリ）。`check_html` は CI / hook と同一ロジック | `npx -y melta-ds-mcp` / `melta-ds-mcp/lint` |
| [`melta-app`](https://www.npmjs.com/package/melta-app) | **React Native 実装**。消費者プロジェクト向け eslint plugin を同梱 | `npm install melta-app` |

> `melta-ds-mcp` 自体の bare import（`import "melta-ds-mcp"`）は非サポート。entry は import しただけで stdio サーバーが起動する CLI なので、`npx melta-ds-mcp` か subpath 経由で使う。entry 規約・deep import 互換・パッケージ分割の予定は [docs/distribution.md](./docs/distribution.md)。

> **自分のデザインシステムで検査したい場合（BYO-DS）**: `melta-ds-mcp` は起動時に読み込むアセット root を自分の DS bundle へ切り替えられる（melta のルールとは混在しない）。4 ファイルの最小構成から始める手順と限界は [docs/distribution.md の BYO-DS 節](./docs/distribution.md#自分のデザインシステムを持ち込むbyo-ds)。

<!-- sec: requirements -->
## 前提条件・互換性

| 項目 | 値 |
|---|---|
| Node | 22 以上（CI は 22 で検証） |
| MCP を使う場合 | stdio 対応クライアントを使用。Claude Code、Codex、Cursor で同じサーバーを指定できる |
| スタイリング | **Tailwind CSS の class ベース前提**。静的 lint は class 属性 / HTML 属性 / DOM 構造を読む |
| 見本の表示 | Tailwind CSS 4 は [テーマの設定](./foundations/theme.md#css変数の定義) を参照。試作用の Tailwind CSS 3 CDN では [DESIGN.md](./DESIGN.md) の `tailwind.config` を使う |
| JSX / Vue | class 属性と HTML 属性の lint は効く。**composition lint（ネスト構造・a11y DOM）は HTML のみ**。JSX の変数経由 class・spread は静的には追えない |
| ライセンス | MIT |

<!-- sec: how -->
## 仕組み — 契約・参照・検証・監視の 4 層

```
① 契約（SSOT）        design/contracts/
                        tokens.json      101 デザイントークン
                        rules.json       107 禁止ルール（ID + severity + detector + alternative）
                        components/      40 contract（web 28 / app 先行 12）
                        recipes/         プラットフォーム具象（web: 生成ミラー / app: RN styleRefs）
                      DESIGN.md は設計ガイド、AGENTS.md は本体の開発手順

② 参照（生成の前）     MCP サーバー（melta-ds-mcp）
                        必要な仕様・値・ルールだけをオンデマンドで渡す

③ 検証（生成の直後〜マージ前）
                      PostToolUse hook   Write/Edit 直後に lint → error は block で自動修正
                      lint CLI / CI      .github/workflows/design-check.yml
                      MCP check_html     CI と同一ロジックの自己検証

④ 監視（その後）       design:drift       ドキュメント ↔ contracts の腐りを検知
                      design:compat      npm 公開版との破壊的変更 × semver 検査
                      design:drift-heal  drift を検出して derived のみ再生成（SSOT は human gate）
```

MCP が公開するツール:

| ツール | 説明 | 入力例 |
|--------|------|--------|
| `get_token` | トークン検索 | `{ "path": "color.primary.600" }` |
| `get_component` | コンポーネント仕様取得（variants / sizes / stateSpecs / anatomy / a11y） | `{ "id": "button" }` |
| `check_rule` | クラス文字列の禁止パターン検査（34パターン自動検出）。文脈依存は conditional 付き | `{ "classes": "text-black shadow-2xl" }` |
| `check_html` | 生成 HTML / JSX 全体を CI / hook と同一ロジックで lint | `{ "source": "<div class=...>" }` |
| `get_rules` | 107 禁止ルール参照（manual 含む全件、filter 対応） | `{ "category": "accessibility" }` |
| `search` | 全文検索（最大 20 件 + truncated 通知） | `{ "query": "card" }` |

Resource は `melta://design-constitution`（`DESIGN.md` 全文）/ `melta://tokens` / `melta://components` / `melta://components/{id}` / `melta://rules` / `melta://rules/auto-detectable`。

web の実装対象は 28 コンポーネント + 13 ファウンデーション + 5 パターン。設計原則は Content First / WCAG 2.1 AA / Semantic Color / 3-Color Rule / 4px Grid / Minimal Elevation / No AI-ish Decoration の 7 つ（[DESIGN.md](./DESIGN.md)）。

<!-- sec: platforms -->
## Web と APP — 1 つの契約が両方に降りる

同じ契約パッケージ（[`melta-contracts`](https://www.npmjs.com/package/melta-contracts)）を web（このリポジトリ / HTML + Tailwind）と APP（[melta-app](https://github.com/tsubotax/melta-app) / React Native）の両実装が購読する。トークンを各実装にコピーして持つ経路は存在しない（二重化の物理防止）。

契約は**規範と具象の 2 層**。規範（`components/*.contract.json`）は variant の語彙・states・tokenRefs・a11y で、全プラットフォーム共通。分岐が正当な箇所（hover→pressed、elevation の表現差、タッチターゲット 44pt 等）は `platformSemantics` で意味論だけを宣言する。具象（`recipes/`）は web が契約の Tailwind からの導出ミラー（鮮度を CI が担保）、app が RN の styleRefs（色は 100% token 参照）を手書きする authoring source。

守らせる仕組みも双方向:

- **web 側 → 互換ゲート**（`npm run design:compat`）: npm 公開版と HEAD の golden diff。token 削除・variant 削除・rule の意味変更を breaking 分類し、semver bump を機械強制する
- **APP 側 → consumer テスト**: melta-app の CI が「契約 subset・token 実在・contractVersion 同期」を照合する。web 側が契約を壊すと APP のテストが赤くなる

melta-app は消費者プロジェクト向けの eslint plugin も npm で配っており、**使う側のコード**で生値の直書きが止まる。RN カタログの live showcase は https://app.melta.tsubotax.com。

<!-- sec: limits -->
## 制約と正直な範囲

**49 / 107 の意味**。「107 禁止ルールを強制する」とは言えない。静的に自動検出できるのは 49 件で、残りは検証経路を `automationStatus` で分類して可視化している（宣言だけのルールをゼロにするための棚卸し）。

<!-- BEGIN:coverage (npm run design:coverage で再生成) -->
| 経路 | 件数 | 内容 |
|------|------|------|
| 静的自動検証 | **49 / 107** | class マッチ 34（MCP `check_rule` 同経路）+ html-attr 7 + composition 8（ネスト + a11y DOM） |
| interaction test | 3 | `tests/modal.spec.ts` が focus trap / Escape / focus 復帰を実機検証 |
| 静的検出 不能 | 3（うち error 3） | `impossible-static`（active/selected/current の特定が意味依存） |
| LLM 審査候補 | 43（うち error 31） | `llm-judge-candidate`（shadow judge 導入までは自動検証なし） |
| human-only | 9（うち error 9） | 人間レビューでのみ守る。`get_rules` で AI に提示 |
| 未分類 | 0（うち error 0） | 棚卸し未了（automationStatus 未宣言） |
<!-- END:coverage -->

この表は `npm run design:coverage` が contracts から生成し、鮮度を `npm run design:drift` が守る。数字は改善のたびに動く。各ルールの状態の SSOT は `rules.json` の `automationStatus`。

**その他の制約**:

- **npm で使える検査**は、ライブラリの `melta-ds-mcp/lint`、コマンドの `melta-lint`、MCP の `check_html`。本体の PostToolUse hook や CI は製品には自動で追加されない。
- **class ベースでないスタイリングは検査できない**。スタイルがマークアップ（class / 属性）に現れないコードでは静的 lint が空振りする
- **JSX の composition lint は未対応**。ネスト構造・a11y DOM の検査は HTML のみ。JSX は class / 属性 lint まで
- **BYO-DS はデータ差し替えのみ**。自分の DS のトークン・ルールを JSON で書けば同じエンジンで検査できるが、component metadata の生成ツールは npm に未同梱で、detector は 6 種固定（`manual` は自動検査しない宣言）。新しい検査ロジックはエンジン側の変更が要る
- **`check_html.passed` は完成承認ではない**。lint-clean draft であってブランド適合の判定ではなく、最終判断は人間に渡す

<!-- sec: security -->
## セキュリティ・データ境界

MCP サーバーも lint エンジンもローカルプロセスで完結する。生成コード・プロンプト・検査結果を外部へ送信する経路はなく、telemetry も持たない。ネットワークに出るのは `npx` によるパッケージ取得と、`npm run design:compat` / `npm run check:pack` / `npm run check:registry` が npm registry や MCP Registry の公開バージョンを照会するときだけ。

<!-- sec: maturity -->
## 成熟度とメンテナンス

- **個人メンテナンスの OSS**（tsubotax）。SLA も専任チームもない。実運用の dogfood（web showcase / RN アプリ）で回している
- **0.x / 1.x の方針**: 契約パッケージ `melta-contracts` は 0.x で、破壊的変更は minor bump で入りうる。ただし破壊的変更の分類は人手ではなく `npm run design:compat` の機械判定で、semver bump を強制する
- **変更の通知経路は [CHANGELOG.md](./CHANGELOG.md)**。リリースごとに Added / Changed / Removed を残す
- **バグ・要望は [GitHub Issues](https://github.com/tsubotax/melta-ui/issues)** へ。手を動かすなら [CONTRIBUTING.md](./CONTRIBUTING.md)（ローカル CI ミラー・生成物の扱い・PR 前チェックリスト）
- **脆弱性は issue ではなく [SECURITY.md](./SECURITY.md) の非公開経路**（GitHub private vulnerability reporting）へ。セキュリティ修正は各パッケージの最新 minor にのみ提供する

<!-- sec: learn-more -->
## もっと知る

| ドキュメント | 内容 |
|---|---|
| [DESIGN.md](./DESIGN.md) | デザイン憲法 + Quick Reference。これだけで基本 UI を生成できる |
| [AGENTS.md](./AGENTS.md) | AI エージェント共通の作業ガイド（読み込みモード・タスク別ガイド・npm scripts） |
| [design/authority.md](./design/authority.md) | SSOT 宣言と値競合時の優先順位 |
| [docs/melta-loop-playbook.md](./docs/melta-loop-playbook.md) | loop / pipeline 自動化の統治原則（自動化 3 Level 分類・SSOT write-protect・Human Gate の Hard / Soft 2 層化・監査ログ）。現状 W2 drift repair が稼働 |
| [docs/benchmarks.md](./docs/benchmarks.md) | ベンチマークのプロトコル（6 条件 × N トライアルで DS 準拠スコアの lift を測る）と既知の限界 |
| [docs/distribution.md](./docs/distribution.md) | npm entry 規約・deep import 互換・BYO-DS（自分の DS を持ち込む）・パッケージ分割の予定 |
| [docs/ai-ready-ds-maturity-model.md](./docs/ai-ready-ds-maturity-model.md) | AI-Ready 成熟度モデル（Lv0 None → Lv4 Verified）。任意のプロジェクトに当てられる |
| [melta-screendiff](https://github.com/tsubotax/melta-screendiff) | UI 変更 PR の Before/After を実キャプチャで比較する Claude Code plugin（別リポジトリ）。このリポジトリの `.claude/screendiff.json` がその設定ファイルで、常設のデモ PR も置いてある。lint が検知できない「見た目の意図」を人間がレビューする側を担う |
| [design/compat/google-designmd.md](./design/compat/google-designmd.md) | Google Labs [design.md spec](https://github.com/google-labs-code/design.md) との対応表。melta の `DESIGN.md` は spec 互換の front matter を含み、`npx @google/design.md lint` が errors: 0 で通る。守備範囲の違いは「spec は DESIGN.md ファイル自体の検証まで、melta は生成コードの検証・CI・hook まで」 |

<!-- sec: license -->
## License

MIT License — [LICENSE](./LICENSE)。同梱アイコンのライセンスは [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) を参照。

Acknowledgments: [Charcoal Icons](https://github.com/pixiv/charcoal)（pixiv Inc., Apache License 2.0）/ [Lucide Icons](https://github.com/lucide-icons/lucide)（ISC License）/ [Tailwind CSS](https://tailwindcss.com/)
