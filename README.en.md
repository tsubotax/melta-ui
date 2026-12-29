<!-- sec: hero -->
# melta UI

[![Design System Check](https://github.com/tsubotax/melta-ui/actions/workflows/design-check.yml/badge.svg?branch=main)](https://github.com/tsubotax/melta-ui/actions/workflows/design-check.yml)

**Turn AI design guidelines into executable contracts that catch violations.**

> 🇯🇵 日本語版（正本）: [README.md](./README.md) · Showcase: https://melta.tsubotax.com (docs and contracts live in this repository)

<!-- sec: lead -->
melta UI provides design values, component specifications, HTML examples styled with Tailwind CSS, and tools for checking generated code. You implement the web components in your product.

<!-- sec: quickstart -->
## Five-minute quick start

### Add a screen to an existing product

Pick a similar screen and reuse the product’s components and theme. Try this prompt with your coding agent.

> Use the settings form as a reference. Add an email field and a Save button using existing components. Check the editing and error states in both light and dark themes, then check the Tab order.

Run the product’s checks and try the result in the browser. If a component is missing or a decision is unclear, consult the specs and design guide for the version the product uses. With custom CSS, apply the values and interaction guidance through your existing styles. Connecting an MCP server and cloning this repository are optional.

### Try a button on a new web page

**Look up a value.** In a project using Node.js 22 or later, read the small button height from the published package.

```bash
npm install melta-contracts
node -p "require('melta-contracts/components/button').sizes.small.height"
```

The result is `32`. This is a design value. You supply the CSS separately.

**Check the result in a browser.** The steps below use the theme and example from the main branch on GitHub. Start with a Tailwind CSS 4 project.

1. Save the [theme CSS](https://github.com/tsubotax/melta-ui/blob/main/web/theme.css) as `melta-theme.css` beside your CSS entry file. Add `@import "./melta-theme.css";` immediately after `@import "tailwindcss";`. The published `melta-ds-mcp@1.10.0` package does not include `theme.css`.
2. Copy the complete Small button from the [size examples](https://github.com/tsubotax/melta-ui/blob/main/components/button.md#サイズバリエーション) into an HTML file that Tailwind scans. Appending small sizing classes to the default ones can leave the height at 40px.
3. With default browser settings, check that the blue button is 32px tall and its hit area is 44px tall. Inside a form, use `type="button"` for actions that should leave the form unsubmitted.

### Let an agent look up specs and check code (optional)

This example connects Claude Code to the npm version of the MCP server. Specify the version your product uses if it has one.

```bash
claude mcp add melta-ui -- npx -y melta-ds-mcp
claude mcp list
```

Once connected, use `get_token` for values and `get_component` for components. After generating HTML, JSX or Vue, run `check_html`, fix errors and check again. Verify dimensions and theme compatibility in a browser even if lint passes.

The instructions on main prioritize existing product components and examples. The npm release 1.10.0 asks the agent to read the design guide first.

<!-- sec: who -->
## Who it's for

- Teams building web screens with coding agents can start with one component. [melta-app](https://github.com/tsubotax/melta-app) provides a React Native implementation.
- Contributors to melta UI can follow the [development and testing guide](./CONTRIBUTING.md).

<!-- sec: proof -->
## Proof — every claim has a verification path

- **49 of the 107 prohibition rules are statically auto-detected.** The rest are classified and surfaced by `automationStatus` instead of being silently unenforced ([rules.json](./design/contracts/rules.json) / breakdown under [Limits](#limits-and-the-honest-scope))
- **Playwright and axe-core** run in CI. The suite had 372 tests on 17 August 2026. See the run history for current totals ([.github/workflows/design-check.yml](./.github/workflows/design-check.yml) / [run history](https://github.com/tsubotax/melta-ui/actions/workflows/design-check.yml))
- **0 diff pixels across five representative reset-CSS environments**, machine-verified with literal pixelmatch comparison ([tests/reset-vrt.spec.ts](./tests/reset-vrt.spec.ts), `npm run test:reset-vrt`)
- **Distributed as three npm packages plus the MCP Registry** ([melta-contracts](https://www.npmjs.com/package/melta-contracts) / [melta-ds-mcp](https://www.npmjs.com/package/melta-ds-mcp) / [melta-app](https://www.npmjs.com/package/melta-app), Registry ID `io.github.tsubotax/melta-ui`)
- **A React Native implementation in a separate repository subscribes to the same contract**; breaking contract changes are caught by its consumer tests when the APP side picks up the new contract version ([melta-app](https://github.com/tsubotax/melta-app) / `npm run design:compat` checks compatibility against the published npm version before publishing)
- **The "AI writes a violation → instant detection → self-repair" loop was measured on an outside project** (2026-08, installed via npm into a private RN app — see [the maturity and maintenance section of the melta-app README](https://github.com/tsubotax/melta-app/blob/main/README.md#成熟度メンテナンス))
- **The drift checks have negative tests of their own** — deliberately breaking things is pinned as a firing condition ([tests/drift-heal.spec.ts](./tests/drift-heal.spec.ts))

<!-- sec: ships -->
## What ships — installable today

| Package | Role | Usage |
|---|---|---|
| [`melta-contracts`](https://www.npmjs.com/package/melta-contracts) | **Contract data** (tokens / rules / component contracts / recipes, JSON only). No build step, framework-agnostic | `npm install melta-contracts` |
| [`melta-ds-mcp`](https://www.npmjs.com/package/melta-ds-mcp) | **MCP server + lint engine** (this repository). `check_html` runs the same logic as CI and the hook | `npx -y melta-ds-mcp` / `melta-ds-mcp/lint` |
| [`melta-app`](https://www.npmjs.com/package/melta-app) | **React Native implementation**, shipping an eslint plugin for consumer projects | `npm install melta-app` |

> A bare import of `melta-ds-mcp` (`import "melta-ds-mcp"`) is unsupported: the entry is a CLI that boots a stdio server on import. Use `npx melta-ds-mcp` or the subpaths. Entry contract, deep-import compatibility and the package-split plan live in [docs/distribution.md](./docs/distribution.md).

> **Want to check against your own design system (BYO-DS)?** `melta-ds-mcp` can switch the asset root it loads at startup to your own DS bundle (melta's rules are not mixed in). The four-file minimum, the setup steps and the limits are in [the BYO-DS section of docs/distribution.md](./docs/distribution.md#自分のデザインシステムを持ち込むbyo-ds).

<!-- sec: requirements -->
## Requirements and compatibility

| Item | Value |
|---|---|
| Node | 22 or later (CI verifies on 22) |
| Optional MCP connection | Use a stdio client. Claude Code, Codex and Cursor can use the same server |
| Styling | **Tailwind, class-based.** Static lint reads class attributes, HTML attributes and DOM structure |
| Rendering the examples | For Tailwind CSS 4, see [theme setup](./foundations/theme.md#css変数の定義). For prototypes on the Tailwind CSS 3 CDN, use the `tailwind.config` in [DESIGN.md](./DESIGN.md) |
| JSX / Vue | Class and HTML-attribute lint applies. **Composition lint (nesting, a11y DOM) is HTML-only.** Classes reaching JSX through a variable or spread are not statically traceable |
| License | MIT |

<!-- sec: how -->
## How it works — contract, lookup, verification, monitoring

```
① Contract (SSOT)     design/contracts/
                        tokens.json      101 design tokens
                        rules.json       107 prohibition rules (id + severity + detector + alternative)
                        components/      40 contracts (28 web / 12 app-first)
                        recipes/         platform concretions (web: generated mirror / app: RN styleRefs)
                      DESIGN.md covers design. AGENTS.md covers work on this repository.

② Lookup (before generation)
                      MCP server (melta-ds-mcp)
                        hands over only the spec, value or rule that is needed, on demand

③ Verification (right after generation → before merge)
                      PostToolUse hook   lint on Write/Edit; errors block and drive an auto-fix
                      lint CLI / CI      .github/workflows/design-check.yml
                      MCP check_html     self-verification with the same logic as CI

④ Monitoring (afterwards)
                      design:drift       catches docs drifting away from contracts
                      design:compat      breaking-change × semver gate against the published npm version
                      design:drift-heal  detects drift and regenerates derived files only (SSOT stays human-gated)
```

The MCP server exposes 6 tools:

| Tool | What it does | Example input |
|------|--------------|---------------|
| `get_token` | Token lookup | `{ "path": "color.primary.600" }` |
| `get_component` | Component spec (variants / sizes / stateSpecs / anatomy / a11y) | `{ "id": "button" }` |
| `check_rule` | Prohibition check on a class string (34 patterns auto-detected; context-dependent ones come back flagged `conditional`) | `{ "classes": "text-black shadow-2xl" }` |
| `check_html` | Lint a whole HTML / JSX source with the same logic as CI and the hook | `{ "source": "<div class=...>" }` |
| `get_rules` | Read the rule registry (all entries including manual ones, filterable) | `{ "category": "accessibility" }` |
| `search` | Full-text search (up to 20 results + a truncated flag) | `{ "query": "card" }` |

Resources: `melta://design-constitution` (the full `DESIGN.md`) / `melta://tokens` / `melta://components` / `melta://components/{id}` / `melta://rules` / `melta://rules/auto-detectable`.

The web surface covers 28 components, 13 foundations and 5 patterns. The design principles are Content First / WCAG 2.1 AA / Semantic Color / 3-Color Rule / 4px Grid / Minimal Elevation / No AI-ish Decoration ([DESIGN.md](./DESIGN.md)).

<!-- sec: platforms -->
## Web and APP — one contract feeds both

The same contract package ([`melta-contracts`](https://www.npmjs.com/package/melta-contracts)) is consumed by the web implementation (this repository, HTML + Tailwind) and by the APP implementation ([melta-app](https://github.com/tsubotax/melta-app), React Native). There is no path where a token is copied into an implementation — duplication is physically prevented.

Contracts have **two layers: normative and concrete**. The normative core (`components/*.contract.json`) holds variant vocabulary, states, tokenRefs and a11y, shared across platforms; where divergence is legitimate (hover→pressed, elevation decomposition, 44pt touch targets) `platformSemantics` declares only the semantics. The concrete layer (`recipes/`) is a generated mirror of the contract's Tailwind on web (freshness enforced in CI) and hand-authored RN styleRefs on app (colors are 100% token references).

Enforcement runs both ways:

- **Web side → compat gate** (`npm run design:compat`): a golden diff between the published npm version and HEAD. Token removals, variant removals and rule semantics changes are classified as breaking, and a semver bump is machine-enforced
- **APP side → consumer tests**: melta-app's CI checks contract subset, token existence and contractVersion sync. Contract breakage on the web side is caught when the APP updates its contract dependency

melta-app also ships an eslint plugin on npm for consumer projects, so raw literal values are blocked in **the code that uses the library**. The live RN catalog showcase is at https://app.melta.tsubotax.com.

<!-- sec: limits -->
## Limits and the honest scope

**What 49 / 107 means.** We do not claim to "enforce 107 prohibition rules". 49 are statically auto-detectable; for the rest, the verification path is classified and made visible via `automationStatus` — the point of the inventory is to leave zero rules that are declared but never checked.

<!-- BEGIN:coverage-en (npm run design:coverage で再生成) -->
| Route | Count | What |
|-------|-------|------|
| Static auto-detection | **49 / 107** | class-match 34 (same path as MCP `check_rule`) + html-attr 7 + composition 8 (nesting + a11y DOM) |
| Interaction test | 3 | `tests/modal.spec.ts` verifies focus trap / Escape / focus return in a real browser |
| Statically undetectable | 3 (3 error) | `impossible-static` (active/selected/current are semantically dependent) |
| LLM-judge candidate | 43 (31 error) | `llm-judge-candidate` (no automated verification until the shadow judge ships) |
| Human-only | 9 (9 error) | Guarded by human review only; surfaced to the AI via `get_rules` |
| Unclassified | 0 (0 error) | Inventory pending (no automationStatus declared) |
<!-- END:coverage-en -->

`npm run design:coverage` generates this table from the contracts and `npm run design:drift` guards its freshness, so the numbers move whenever the harness improves. The SSOT for each rule's state is the `automationStatus` field in `rules.json`.

**Other limits**:

- **Checks available from npm** include the `melta-ds-mcp/lint` library, the `melta-lint` CLI and the `check_html` MCP tool. Installing a package leaves your project’s hooks and CI unchanged.
- **Styling that isn't class-based cannot be inspected.** If style never lands in the markup (class / attributes), static lint fires on nothing
- **Composition lint does not cover JSX.** Nesting and a11y-DOM checks are HTML-only; JSX gets class and attribute lint
- **BYO-DS is data replacement only.** Write your DS's tokens and rules as JSON and the same engine checks against them, but the component-metadata generator is not shipped on npm and the detector set is fixed at 6 kinds (`manual` declares a rule as not auto-checked). New checking logic requires an engine change
- **`check_html.passed` is not sign-off.** It means lint-clean draft, not brand-approved. The final call stays with a human

<!-- sec: security -->
## Security and data boundary

Both the MCP server and the lint engine run entirely as local processes. There is no path that sends generated code, prompts or check results anywhere, and there is no telemetry. The only network traffic is `npx` fetching the package, plus `npm run design:compat` / `npm run check:pack` / `npm run check:registry` querying published versions on the npm registry and the MCP Registry.

<!-- sec: maturity -->
## Maturity and maintenance

- **A personally maintained OSS project** (tsubotax). No SLA, no dedicated team. It is kept honest by dogfooding in production (the web showcase and an RN app)
- **0.x / 1.x policy**: the contract package `melta-contracts` is still 0.x, so breaking changes can arrive in a minor bump. What is *not* left to judgement is the classification — `npm run design:compat` decides mechanically and forces the semver bump
- **Changes are announced through [CHANGELOG.md](./CHANGELOG.md)**, with Added / Changed / Removed per release
- **Bugs and requests go to [GitHub Issues](https://github.com/tsubotax/melta-ui/issues)**. If you want to send a patch, start from [CONTRIBUTING.md](./CONTRIBUTING.md) (local CI mirror, generated files, pre-PR checklist)
- **Vulnerabilities go through [SECURITY.md](./SECURITY.md), not issues** (GitHub private vulnerability reporting). Security fixes land on the latest published minor of each package only

<!-- sec: learn-more -->
## Learn more

| Document | What's in it |
|---|---|
| [DESIGN.md](./DESIGN.md) | The design constitution + Quick Reference. Enough on its own to generate basic UI |
| [AGENTS.md](./AGENTS.md) | Agent-neutral working guide (reading modes, task-based guide, npm scripts) |
| [design/authority.md](./design/authority.md) | SSOT declaration and precedence when values conflict |
| [docs/melta-loop-playbook.md](./docs/melta-loop-playbook.md) | Governance for loop / pipeline automation (three automation levels, SSOT write-protect, hard/soft human gates, audit log). W2 drift repair is live today |
| [docs/benchmarks.md](./docs/benchmarks.md) | The benchmark protocol (six conditions × N trials measuring the lift in DS-compliance score) and its known limits |
| [docs/distribution.md](./docs/distribution.md) | npm entry contract, deep-import compatibility, BYO-DS (bring your own design system), package-split plan |
| [docs/ai-ready-ds-maturity-model.md](./docs/ai-ready-ds-maturity-model.md) | An AI-Ready maturity model (Lv0 None → Lv4 Verified) you can run against any project |
| [melta-screendiff](https://github.com/tsubotax/melta-screendiff) | A Claude Code plugin (separate repository) that compares Before/After of a UI-changing PR with real captures. The `.claude/screendiff.json` in this repository is its config, and a standing demo PR lives here too. It covers the side lint cannot reach — a human reviewing whether the change looks the way it was meant to |
| [design/compat/google-designmd.md](./design/compat/google-designmd.md) | Mapping against the Google Labs [design.md spec](https://github.com/google-labs-code/design.md). melta's `DESIGN.md` carries spec-compatible front matter and passes `npx @google/design.md lint` with errors: 0. The difference in reach: the spec validates the DESIGN.md file itself, melta validates the generated code through CI and hooks |

<!-- sec: license -->
## License

MIT License — [LICENSE](./LICENSE). Icon licenses are listed in [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md).

Acknowledgments: [Charcoal Icons](https://github.com/pixiv/charcoal) (pixiv Inc., Apache License 2.0) / [Lucide Icons](https://github.com/lucide-icons/lucide) (ISC License) / [Tailwind CSS](https://tailwindcss.com/)
