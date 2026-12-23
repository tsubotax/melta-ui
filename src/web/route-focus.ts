export interface RouteFocusOptions {
  /** 操作を始めた時点で判定する。不明な場合はブラウザに任せる。 */
  origin?: "pointer" | "keyboard" | "auto";
  preventScroll?: boolean;
}

/** 遷移を始めた元の click で判定。Firefox はリンクを Enter で開いても detail が 1 になる。 */
export function routeOriginFromClick(event: MouseEvent): NonNullable<RouteFocusOptions["origin"]> {
  if (!event.isTrusted) return "auto";
  if ("pointerType" in event) return event.pointerType ? "pointer" : "keyboard";
  return event.detail > 0 ? "pointer" : "keyboard";
}

// タブ復帰の focus と、DOM を再利用した別のフォーカス移動を区別する。
const resuming = new WeakMap<HTMLElement, () => void>();

function waitForResume(target: HTMLElement) {
  const view = target.ownerDocument.defaultView;
  if (!view || resuming.has(target)) return;
  const onResume = () => {
    // 背景で DOM から外れた場合、blur がなくても次の操作まで起点を残さない。
    if (!isActive(target)) return release(target);
    // window の直後に要素の focus が続く場合だけ、以前の起点を保つ。
    view.requestAnimationFrame(() => {
      if (resuming.get(target) === onResume) resuming.delete(target);
    });
  };
  resuming.set(target, onResume);
  view.addEventListener("focus", onResume, { once: true });
}

function cancelResume(target: HTMLElement) {
  const listener = resuming.get(target);
  if (!listener) return false;
  target.ownerDocument.defaultView?.removeEventListener("focus", listener);
  return resuming.delete(target);
}

function release(target: HTMLElement) {
  cancelResume(target);
  target.removeAttribute("data-melta-route-focus");
  target.removeEventListener("blur", clearOrigin);
  target.removeEventListener("focus", clearOrigin);
}

function clearOrigin(event: FocusEvent) {
  const target = event.currentTarget as HTMLElement;
  if (event.type === "blur" && !target.ownerDocument.hasFocus() && isActive(target)) {
    waitForResume(target);
    return;
  }
  if (event.type === "focus" && !event.relatedTarget && cancelResume(target)) return;
  release(target);
}

// 見出しと nav だけを受け付ける。role は、要素本来の役割を明示する場合に限る。
const startSelector = ":is(h1,h2,h3,h4,h5,h6):is(:not([role]),[role='heading' i])," +
  "nav:is(:not([role]),[role='navigation' i])";

function isActive(target: HTMLElement) {
  return (target.getRootNode() as Document | ShadowRoot).activeElement === target;
}

/**
 * 遷移後の見出し、または戻るリンクを含む短いnavにだけフォーカスを移す。
 * タブ順と初期表示の制御は呼び出し側が持つ。DOMのグローバル監視は行わない。
 */
export function focusRouteStart(
  target: HTMLElement | null,
  { origin = "auto", preventScroll = true }: RouteFocusOptions = {},
): boolean {
  if (!target?.isConnected || target.isContentEditable ||
      target.closest("[hidden], [inert], [aria-hidden='true' i]") ||
      !target.matches(startSelector) ||
      target.getAttribute("tabindex") !== "-1") return false;

  if (target.matches("nav") &&
      !target.getAttribute("aria-label")?.trim() && !target.getAttribute("aria-labelledby")?.trim()) {
    return false;
  }

  target.focus({ preventScroll });
  if (!isActive(target)) return false;
  // :focus-visible は後から Shift を押すだけでも変わる。起点はこの遷移に限って保持する。
  const mode = origin === "pointer" || origin === "keyboard" ? origin : "auto";
  // static の場合、縦線が画面全体に伸びる。キーボードでは移動先の内側に枠を描く。
  const unpositioned = mode !== "pointer" &&
    target.ownerDocument.defaultView?.getComputedStyle(target).position === "static";
  if (unpositioned && mode === "auto") {
    release(target);
    return true;
  }
  target.setAttribute("data-melta-route-focus", unpositioned ? "outline" : mode);
  if (!target.ownerDocument.hasFocus()) waitForResume(target);
  target.addEventListener("blur", clearOrigin);
  // DOM から外すと blur が発火しないブラウザでも、再利用時に前の起点を持ち越さない。
  target.addEventListener("focus", clearOrigin);
  return true;
}
