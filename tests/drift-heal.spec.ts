import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import {
  hasLoopPlaybookDrift,
  parseGitStatusPaths,
  protectedPathMatches,
  touchesSSOT,
} from "../scripts/design/loops/drift-heal.js";

/** 子プロセスの中だけで検査対象を差し替え、実際の検査を通した標準出力と標準エラーを返す。 */
function runDriftCheck(fault: "missing-playbook" | "missing-ci-command" | "warning-and-theme") {
  const source = `
    import fs from "node:fs";
    import { syncBuiltinESMExports } from "node:module";
    import { resolve } from "node:path";

    const fault = process.argv[1];
    const playbook = resolve("docs/melta-loop-playbook.md");
    const { existsSync, readFileSync } = fs;
    fs.existsSync = (path) => {
      if (fault === "missing-playbook" && path === playbook) return false;
      if (fault === "warning-and-theme" && path === resolve("web/theme.css")) return false;
      return existsSync(path);
    };
    fs.readFileSync = (path, ...args) => {
      const content = readFileSync(path, ...args);
      if (fault === "missing-ci-command" && path === resolve(".github/workflows/design-check.yml")) {
        return content.replaceAll("npm run design:check", "");
      }
      if (fault === "warning-and-theme" && path === playbook) {
        return content.replaceAll("Level 3 observation cron", "");
      }
      return content;
    };
    syncBuiltinESMExports();
    await import("./scripts/design/drift-check.ts");
  `;
  const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "--eval", source, fault], {
    encoding: "utf8",
  });
  expect(result.status, result.stderr).toBe(1);
  expect(result.stdout).toContain("=== 10. Loop playbook self-drift ===");
  expect(result.stdout).toContain("=== Summary ===");
  return result;
}

test.describe("drift-heal safety rails", () => {
  test("touchesSSOT catches protected governance and SSOT paths", () => {
    const protectedPaths = [
      "design/contracts/rules.json",
      "design/contracts/tokens.json",
      "design/contracts/components/button.contract.json",
      "design/schemas/component.schema.json",
      "design/authority.md",
      "DESIGN.md",
      "AGENTS.md",
      ".design-baseline.json",
      "docs/melta-loop-playbook.md",
    ];

    expect(touchesSSOT(protectedPaths)).toEqual(protectedPaths);
  });

  test("touchesSSOT allows generated and runtime outputs", () => {
    expect(
      touchesSSOT([
        "docs/index.html",
        "llms.txt",
        "llms-full.txt",
        "metadata/components.json",
        ".melta-loop/runs.jsonl",
      ])
    ).toEqual([]);
  });

  test("protectedPathMatches returns the matching guard reason", () => {
    expect(protectedPathMatches("design/contracts/tokens.json")?.reason).toContain("SSOT");
    expect(protectedPathMatches("metadata/components.json")).toBeNull();
  });

  test("parseGitStatusPaths includes tracked, renamed, and untracked files", () => {
    const output = [
      " M docs/index.html",
      "R  metadata/old.json -> metadata/components.json",
      "?? llms.txt",
    ].join("\n");

    expect(parseGitStatusPaths(output)).toEqual([
      "docs/index.html",
      "llms.txt",
      "metadata/components.json",
      "metadata/old.json",
    ]);
  });

  test("hasLoopPlaybookDrift only escalates section 10 drift", () => {
    const section9 = [
      "=== 9. README 検証カバレッジ表の鮮度 ===",
      "  ⚠️  DRIFT: README.md mismatch",
      "=== 10. Loop playbook self-drift ===",
      "  ✓ Loop playbook OK",
    ].join("\n");
    const section10 = [
      "=== 10. Loop playbook self-drift ===",
      "  ⚠️  DRIFT: Loop playbook missing script",
      "=== Summary ===",
    ].join("\n");

    expect(hasLoopPlaybookDrift(section9)).toBe(false);
    expect(hasLoopPlaybookDrift(section10)).toBe(true);
  });

  test("手順書が無ければ、見出しとエラーを別々に受け取っても止める", () => {
    const { stdout, stderr } = runDriftCheck("missing-playbook");
    expect(stderr).toMatch(/DRIFT: .*docs\/melta-loop-playbook\.md が存在しません/);
    expect(hasLoopPlaybookDrift(stdout + stderr)).toBe(true);
  });

  test("CI 側だけで必須コマンドが抜けたときも止める", () => {
    const { stdout, stderr } = runDriftCheck("missing-ci-command");
    expect(stderr).toMatch(/DRIFT: .*design-check\.yml: .*npm run design:check/);
    expect(hasLoopPlaybookDrift(stdout + stderr)).toBe(true);
  });

  test("手順書の警告と別の節のエラーが重なっても、手順書のずれと扱わない", () => {
    const { stdout, stderr } = runDriftCheck("warning-and-theme");
    expect(stderr).toMatch(/WARN: .*Level 3 observation cron/);
    expect(stderr).toMatch(/DRIFT: .*web\/theme\.css/);
    expect(hasLoopPlaybookDrift(stdout + stderr)).toBe(false);
  });

  test("別のエラーの本文にある印を拾わない", () => {
    expect(hasLoopPlaybookDrift("  ⚠️  DRIFT: README.md に DRIFT: [loop-playbook] の記述")).toBe(false);
  });
});
