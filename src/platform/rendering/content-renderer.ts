import { Component, MarkdownRenderer, type App } from "obsidian";
import { fencedBlocks, replaceFencedBlock } from "@/src/markdown/blocks/fenced-blocks";
import { getCodeTabApi, renderCodeTab, type CodeTabSession } from "@/src/integrations/code-tab";
import type { ContentTarget, ContentPresentation } from "./model";

interface Part {
  source: string;
  kind: "markdown" | "tab" | "tikz";
  blockIndex?: number;
}
interface RenderPart extends Part {
  el: HTMLElement;
  scope: Component;
  controller: AbortController;
  session?: CodeTabSession;
  ready: Promise<void>;
  sourcePath: string;
  readOnly: boolean;
  footnotes: string;
}
interface Mount {
  el: HTMLElement;
  scope: Component;
  controller: AbortController;
  parts: RenderPart[];
  target?: ContentTarget;
  presentation?: ContentPresentation;
  ro: ResizeObserver;
  mo: MutationObserver;
  connected: boolean;
}

function split(markdown: string): Part[] {
  const out: Part[] = [];
  let position = 0;
  fencedBlocks(markdown).forEach((block, blockIndex) => {
    if (block.language !== "tab" && block.language !== "tikz") {
      return;
    }
    if (block.start > position) {
      out.push({ kind: "markdown", source: markdown.slice(position, block.start) });
    }
    out.push({
      kind: block.language,
      source: block.language === "tab" ? block.source : markdown.slice(block.start, block.end),
      blockIndex,
    });
    position = block.end;
  });
  if (position < markdown.length) {
    out.push({ kind: "markdown", source: markdown.slice(position) });
  }
  return out;
}

/** Reuse live handles on source changes; remove components and observers with the actual DOM mount. */
export class ContentRenderer {
  private mounts = new Map<HTMLElement, Mount>();
  private watches = new Map<Document, MutationObserver>();
  constructor(
    private app: App,
    private owner: Component,
    private sourcePath: () => string,
  ) {
    owner.register(() => this.dispose());
    owner.registerEvent(
      app.vault.on("rename", (file) => {
        if (file.path === sourcePath()) {
          this.refreshContext();
        }
      }),
    );
  }
  render(
    el: HTMLElement,
    markdown: string,
    target?: ContentTarget,
    presentation?: ContentPresentation,
  ): void {
    const parts = split(markdown);
    const previous = this.mounts.get(el);
    if (
      previous &&
      previous.parts.length === parts.length &&
      previous.parts.every((part, i) => part.kind === parts[i].kind)
    ) {
      previous.target = target;
      previous.presentation = presentation;
      parts.forEach((part, index) => {
        const live = previous.parts[index];
        live.blockIndex = part.blockIndex;
        this.refreshPart(previous, live, part.source);
      });
      return;
    }
    this.release(el);
    el.empty();
    const doc = el.ownerDocument;
    const win = doc.defaultView!;
    const scope = this.owner.addChild(new Component());
    const changed = () => {
      this.mounts.get(el)?.target?.changed();
    };
    const mount: Mount = {
      el,
      scope,
      controller: new AbortController(),
      parts: [],
      target,
      presentation,
      connected: el.isConnected,
      ro: new win.ResizeObserver(changed),
      mo: new win.MutationObserver(changed),
    };
    this.mounts.set(el, mount);
    mount.ro.observe(el);
    mount.mo.observe(el, { childList: true, subtree: true });
    if (!this.watches.has(doc)) {
      const observer = new win.MutationObserver(() => {
        for (const current of [...this.mounts.values()]) {
          if (current.el.ownerDocument !== doc) {
            continue;
          }
          if (current.el.isConnected) {
            current.connected = true;
          } else if (current.connected) {
            this.release(current.el);
          }
        }
      });
      observer.observe(doc.body, { childList: true, subtree: true });
      this.watches.set(doc, observer);
    }
    for (const part of parts) {
      const live: RenderPart = {
        ...part,
        el: el.createDiv("mm-plugin-content"),
        scope: scope.addChild(new Component()),
        controller: new AbortController(),
        ready: Promise.resolve(),
        sourcePath: this.sourcePath(),
        readOnly: target?.readOnly() ?? true,
        footnotes: part.kind === "markdown" ? (presentation?.footnotes(part.source) ?? "") : "",
      };
      mount.parts.push(live);
      live.ready = this.renderPart(mount, live);
    }
  }
  /** File identity and editability can change without any Markdown source change. */
  refreshContext(): void {
    for (const mount of this.mounts.values()) {
      for (const part of mount.parts) {
        this.refreshPart(mount, part, part.source);
      }
    }
  }
  private refreshPart(mount: Mount, part: RenderPart, source: string): void {
    const sourcePath = this.sourcePath();
    const readOnly = mount.target?.readOnly() ?? true;
    const footnotes = part.kind === "markdown" ? (mount.presentation?.footnotes(source) ?? "") : "";
    const presentationChanged = part.footnotes !== footnotes;
    const sourceChanged = part.source !== source;
    const pathChanged = part.sourcePath !== sourcePath;
    const modeChanged = part.readOnly !== readOnly;
    if (!sourceChanged && !pathChanged && !modeChanged && !presentationChanged) {
      if (part.kind === "markdown") {
        mount.presentation?.onRendered(part.el, source);
      }
      return;
    }
    part.source = source;
    part.sourcePath = sourcePath;
    part.readOnly = readOnly;
    part.footnotes = footnotes;
    if (part.session) {
      // Do not submit unchanged source while a live editor is typing; context-only updates remain context-only.
      part.session.update({
        ...(sourceChanged ? { source } : {}),
        ...(pathChanged ? { sourcePath } : {}),
        ...(modeChanged ? { readOnly } : {}),
      });
    } else if (sourceChanged || pathChanged || presentationChanged) {
      part.controller.abort();
      mount.scope.removeChild(part.scope);
      part.scope = mount.scope.addChild(new Component());
      part.controller = new AbortController();
      part.el.empty();
      part.ready = this.renderPart(mount, part);
    }
  }
  private async renderPart(mount: Mount, part: RenderPart): Promise<void> {
    const signal = part.controller.signal;
    try {
      if (part.kind === "tab" && getCodeTabApi(part.el.ownerDocument)) {
        part.el.classList.add("mm-plugin-live");
        // Prevent canvas shortcuts only within interactive plugin controls, retaining node/card drag elsewhere.
        const stop = (event: Event) => {
          if (
            (event.target as Element).closest(
              "button,input,textarea,select,[contenteditable],.cm-editor,[role=tab]",
            )
          ) {
            event.stopPropagation();
          }
        };
        for (const type of ["pointerdown", "dblclick", "keydown", "keyup", "contextmenu"]) {
          part.el.addEventListener(type, stop);
        }
        part.scope.register(() => {
          for (const type of ["pointerdown", "dblclick", "keydown", "keyup", "contextmenu"]) {
            part.el.removeEventListener(type, stop);
          }
        });
        part.session = await renderCodeTab(
          {
            container: part.el,
            component: part.scope,
            id: `${mount.target?.id ?? "preview"}:${part.blockIndex}`,
            source: part.source,
            sourcePath: part.sourcePath,
            readOnly: part.readOnly,
            onEditingChange: () => mount.target?.changed(),
            onChange: async (expected, next) => {
              const target = mount.target;
              if (!target || target.readOnly()) {
                throw new Error("导图内容当前不可编辑");
              }
              const current = target.read();
              const blocks = fencedBlocks(current);
              let index = part.blockIndex!;
              if (blocks[index]?.source !== expected) {
                const matches = blocks
                  .map((block, i) =>
                    block.language === "tab" && block.source === expected ? i : -1,
                  )
                  .filter((i) => i >= 0);
                if (matches.length !== 1) {
                  throw new Error("代码块已变更，请重新打开后再保存");
                }
                index = matches[0];
              }
              await target.change(current, replaceFencedBlock(current, index, expected, next));
            },
          },
          signal,
          () => mount.target?.changed(),
        );
        return;
      }
      const source = part.kind === "tab" ? `\`\`\`\`tab\n${part.source}\`\`\`\`\n` : part.source;
      // No OpenAPI: show the unhandled block as code without invoking an old plugin's independent writer.
      if (part.kind === "tab") {
        part.el.createEl("pre").createEl("code", { text: source });
        return;
      }
      if (part.kind === "tikz") {
        await this.renderTikz(part, signal);
      } else {
        await MarkdownRenderer.render(
          this.app,
          source + (part.footnotes ? `\n\n${part.footnotes}` : ""),
          part.el,
          part.sourcePath,
          part.scope,
        );
        if (!signal.aborted) {
          mount.presentation?.onRendered(part.el, part.source);
        }
      }
      mount.target?.changed();
    } catch (error) {
      if (signal.aborted || mount.controller.signal.aborted) {
        return;
      }
      part.el.dataset.renderState = "error";
      console.error("mindmap-studio: content render", error);
      part.el.createEl("pre", { text: part.source });
    }
  }
  private async renderTikz(part: RenderPart, signal: AbortSignal): Promise<void> {
    const root = part.el;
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
      await MarkdownRenderer.render(this.app, part.source, root, part.sourcePath, part.scope);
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
  async prepare(): Promise<void> {
    await Promise.all(
      [...this.mounts.values()].flatMap((mount) =>
        mount.parts.map(async (part) => {
          await part.ready;
          await part.session?.prepare();
        }),
      ),
    );
  }
  release(el: HTMLElement): void {
    const mount = this.mounts.get(el);
    if (!mount) {
      return;
    }
    this.mounts.delete(el);
    mount.controller.abort();
    mount.ro.disconnect();
    mount.mo.disconnect();
    for (const part of mount.parts) {
      part.controller.abort();
      part.session?.dispose();
    }
    this.owner.removeChild(mount.scope);
  }
  dispose(): void {
    for (const el of this.mounts.keys()) {
      this.release(el);
    }
    for (const observer of this.watches.values()) {
      observer.disconnect();
    }
    this.watches.clear();
  }
}
