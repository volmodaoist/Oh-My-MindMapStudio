import { MarkdownRenderer, type App, type Component } from "obsidian";

/** TikZ 宿主等待协议：最终 SVG、尺寸规范化和取消清理；LaTeX 原文保持不变。 */
export async function renderTikz(
  app: App,
  source: string,
  root: HTMLElement,
  sourcePath: string,
  scope: Component,
  signal: AbortSignal,
): Promise<void> {
  const win = root.ownerDocument.defaultView!;
  root.classList.add("mm-plugin-tikz");
  root.dataset.renderState = "pending";
  let finish!: () => void;
  const ready = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const onFinished = () =>
    queueMicrotask(() => {
      root.dataset.renderState = "ready";
      finish();
    });
  root.addEventListener("tikzjax-load-finished", onFinished);
  signal.addEventListener("abort", finish, { once: true });
  let timeout: number | undefined;
  try {
    await MarkdownRenderer.render(app, source, root, sourcePath, scope);
    if (root.querySelector('script[type="text/tikz"],svg')) {
      await Promise.race([
        ready,
        new Promise<never>((_resolve, reject) => {
          timeout = win.setTimeout(() => reject(new Error("TikZ 渲染超时")), 60000);
        }),
      ]);
    }
    if (signal.aborted) {
      return;
    }
    const svg = root.querySelector("svg");
    if (
      svg &&
      !svg.hasAttribute("viewBox") &&
      svg.width.baseVal.value > 0 &&
      svg.height.baseVal.value > 0
    ) {
      svg.setAttribute("viewBox", `0 0 ${svg.width.baseVal.value} ${svg.height.baseVal.value}`);
    }
    if (svg) {
      Object.assign(svg.style, { maxWidth: "100%", height: "auto", display: "block" });
    }
    root.dataset.renderState = "ready";
  } finally {
    if (timeout !== undefined) {
      win.clearTimeout(timeout);
    }
    root.removeEventListener("tikzjax-load-finished", onFinished);
    signal.removeEventListener("abort", finish);
  }
}
