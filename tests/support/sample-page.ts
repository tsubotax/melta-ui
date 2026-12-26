/**
 * 文書の見本（components/*.md の HTML・CSS・JavaScript）を、実ブラウザで 1 枚のページにして開くための道具。
 * sample-handlers-browser.spec.ts・sample-toast-browser.spec.ts・sample-modal-browser.spec.ts が使う。
 * CSS は Tailwind CSS 4 + web/theme.css でビルドする。
 */
import type { Locator, Page } from "@playwright/test";
import { buildTailwind4Theme } from "../../scripts/design/export-tailwind4-theme.js";
import { samplePageHtml, type DocSample } from "./doc-samples.js";
import { classesIn, createTailwind4Compiler } from "./tailwind4-compile.js";

const theme = buildTailwind4Theme();

// クリップボードは安全なオリジンでしか使えないので、見本のページは localhost の URL で返す
export const ORIGIN = "http://localhost:3333";
const SAMPLE_URL = `${ORIGIN}/__doc-sample__/index.html`;

export type SampleParts = Pick<DocSample, "html" | "blockScripts" | "css">;

export interface OpenOptions {
  /** 見本の HTML の差し替え（1 つのコードブロックが 1 要素） */
  html?: string[];
  /** 見本の JavaScript の差し替え */
  scripts?: string[];
  /** 見本の前に足す HTML */
  before?: string;
  /** JavaScript が付け外しする class（HTML の class 属性からは拾えないもの） */
  classes?: string[];
  /** テストの都合で足す CSS */
  css?: string;
  /** false にすると、動きを減らす設定を使わない */
  reducedMotion?: boolean;
  viewport?: { width: number; height: number };
}

/** 見本を 1 枚のページにして開く。返り値は、ページで起きたエラーの一覧（あとから増える） */
export async function openSample(page: Page, sample: SampleParts, options: OpenOptions = {}): Promise<string[]> {
  const html = options.html ?? sample.html.map((block) => block.code);
  const scripts = options.scripts ?? sample.blockScripts;
  const compiler = await createTailwind4Compiler(theme);
  const css = [
    compiler.build([...classesIn(html.join("\n") + (options.before ?? "")), ...(options.classes ?? [])]),
    ...sample.css,
    options.css ?? "",
  ].join("\n");
  const pageHtml = samplePageHtml({ html, scripts, css, before: options.before });

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize(options.viewport ?? { width: 1000, height: 700 });
  // 動きの途中を見ないように、既定では動きを減らす設定にする
  await page.emulateMedia({ reducedMotion: options.reducedMotion === false ? "no-preference" : "reduce" });
  // 見本のページだけを返す。外への通信はさせない
  await page.route("**/*", (route) =>
    route.request().url() === SAMPLE_URL
      ? route.fulfill({ contentType: "text/html; charset=utf-8", body: pageHtml })
      : route.abort()
  );
  await page.goto(SAMPLE_URL);
  return errors;
}

/** 文書に 1 つだけ載っている JavaScript のコードブロック */
export function onlyScript(sample: DocSample): string {
  if (sample.blockScripts.length !== 1) {
    throw new Error(`${sample.path} の JavaScript のコードブロックが ${sample.blockScripts.length} 個あります（1 個のはず）`);
  }
  return sample.blockScripts[0];
}

/**
 * calls（"f" や "window.f"）を、書かれた形のままページのグローバルで評価したときの種類（typeof の結果）。
 * トップレベルの const で定義した関数は、"f" なら "function"、"window.f" なら "undefined" になる。
 */
export async function kindsInPage(page: Page, calls: string[]): Promise<Record<string, string>> {
  return page.evaluate(
    (list) => Object.fromEntries(list.map((call) => [call, (0, eval)(`typeof ${call}`) as string])),
    calls
  );
}

/** el で始まった transition の対象プロパティを、window.__transitions に記録する */
export async function recordTransitions(target: Locator): Promise<void> {
  await target.evaluate((el) => {
    const runs: string[] = [];
    (window as unknown as { __transitions: string[] }).__transitions = runs;
    el.addEventListener("transitionrun", (event) => {
      if (event.target === el) runs.push((event as TransitionEvent).propertyName);
    });
  });
}

export function transitions(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __transitions: string[] }).__transitions);
}

/** いまフォーカスがある要素の id（無ければ aria-controls の値） */
export function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "(なし)";
    return el.id || el.getAttribute("aria-controls") || el.tagName;
  });
}

/**
 * 外側の部品（Modal や Drawer）の代わりに、document で Escape を数え始める。
 * 見本の JavaScript より後に登録するので、見本が止めなかった Escape だけが、ここに届く
 */
export async function countOuterEscapes(page: Page): Promise<void> {
  await page.evaluate(() => {
    const counter = window as unknown as { __outerEscapes: number };
    counter.__outerEscapes = 0;
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") counter.__outerEscapes += 1;
    });
  });
}

/** countOuterEscapes を呼んでから、外側の部品に届いた Escape の数 */
export function outerEscapes(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __outerEscapes: number }).__outerEscapes);
}

/**
 * かな漢字変換の途中であることを示す、キーイベントの印。
 * ブラウザによって、isComposing に付くか、keyCode が 229 になる
 */
export type ComposingMark = { isComposing: true } | { keyCode: 229 };
export const COMPOSING: ComposingMark = { isComposing: true };
export const KEYCODE_229: ComposingMark = { keyCode: 229 };

/**
 * 変換を取り消すときの Escape を、フォーカスのある要素に送る。
 * 実際の変換はテストから起こせないので、同じ印の付いたキーイベントを送る
 */
export async function sendComposingEscape(page: Page, mark: ComposingMark): Promise<void> {
  await page.evaluate((init) => {
    (document.activeElement as Element).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init })
    );
  }, mark);
}

/** すでに積まれている 0 秒のタイマーが動き終わるのを待つ。Dropdown と Date Picker が Tab のあとに閉じる処理は、タイマーで動く */
export function afterTimers(page: Page): Promise<void> {
  return page.evaluate(() => new Promise<void>((done) => setTimeout(done, 0)));
}

/** 複数の文書の見本を、1 枚のページに並べるためにまとめる（書いた順に並ぶ） */
export function combineSamples(...samples: SampleParts[]): SampleParts {
  return {
    html: samples.flatMap((sample) => sample.html),
    blockScripts: samples.flatMap((sample) => sample.blockScripts),
    css: samples.flatMap((sample) => sample.css),
  };
}

/** 動きを減らす設定のときに待たない、という守り（Accordion・Alert・Toast の JavaScript に同じ行がある） */
export const WAIT_LINE = "var wait = style.transitionProperty === 'none' ? 0 : parseFloat(style.transitionDuration) * 1000;";
export const WAIT_ALWAYS = "var wait = parseFloat(style.transitionDuration) * 1000;";
