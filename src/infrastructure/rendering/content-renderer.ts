import { Component, MarkdownRenderer, type App } from "obsidian";
import { getCodeTabApi } from "@/src/infrastructure/integrations/code-tab";
import type { ContentTarget, ContentPresentation, RenderPart, ContentMount } from "./model";
import { ContentKind, splitContent } from "./parts";
import { RendererMount } from "./extension";
import { changeContentBlock } from "./edits";
import { isolateContentControls } from "./controls";
import { renderHostedCodeTab } from "./code-tab";
import { renderTikz } from "./tikz";
import type { RendererRegistry, RendererContext } from "@/src/infrastructure/openapi/renderers";

/** Reuse live handles on source changes; remove components and observers with the actual DOM mount. */
export class ContentRenderer {
  private mounts = new Map<HTMLElement, ContentMount>();
  private watches = new Map<Document, MutationObserver>();
  constructor(
    private app: App,
    private owner: Component,
    private sourcePath: () => string,
    private registry: RendererRegistry,
  ) {
    owner.register(() => this.dispose());
    owner.register(
      registry.subscribe(() => {
        for (const mount of [...this.mounts.values()]) {
          this.render(
            mount.el,
            mount.target?.read() ?? mount.markdown,
            mount.target,
            mount.presentation,
          );
        }
      }),
    );
    owner.registerEvent(
      app.vault.on("rename", (file) => {
        if (
          file.path === sourcePath() ||
          [...this.mounts.values()].some((mount) => mount.target?.sourcePath?.() === file.path)
        ) {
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
    const parts = splitContent(markdown, this.registry);
    const previous = this.mounts.get(el);
    if (
      previous &&
      previous.parts.length === parts.length &&
      previous.parts.every(
        (part, i) => part.kind === parts[i].kind && part.registration === parts[i].registration,
      )
    ) {
      previous.markdown = markdown;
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
    const mount: ContentMount = {
      el,
      scope,
      controller: new AbortController(),
      parts: [],
      markdown,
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
        sourcePath: target?.sourcePath?.() ?? this.sourcePath(),
        readOnly: target?.readOnly() ?? true,
        footnotes:
          part.kind === ContentKind.Markdown ? (presentation?.footnotes(part.source) ?? "") : "",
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
  private refreshPart(mount: ContentMount, part: RenderPart, source: string): void {
    const sourcePath = mount.target?.sourcePath?.() ?? this.sourcePath();
    const readOnly = mount.target?.readOnly() ?? true;
    const footnotes =
      part.kind === ContentKind.Markdown ? (mount.presentation?.footnotes(source) ?? "") : "";
    const presentationChanged = part.footnotes !== footnotes;
    const sourceChanged = part.source !== source;
    const pathChanged = part.sourcePath !== sourcePath;
    const modeChanged = part.readOnly !== readOnly;
    if (!sourceChanged && !pathChanged && !modeChanged && !presentationChanged) {
      if (part.kind === ContentKind.Markdown) {
        mount.presentation?.onRendered(part.el, source);
      }
      return;
    }
    part.source = source;
    part.sourcePath = sourcePath;
    part.readOnly = readOnly;
    part.footnotes = footnotes;
    if (part.extension) {
      part.extension.update(this.context(mount, part));
    } else if (part.session) {
      // Do not submit unchanged source while a live editor is typing; context-only updates remain context-only.
      part.session.update({
        ...(sourceChanged ? { source } : {}),
        ...(pathChanged ? { sourcePath } : {}),
        ...(modeChanged ? { readOnly } : {}),
      });
    } else if (sourceChanged || pathChanged || modeChanged || presentationChanged) {
      part.controller.abort();
      mount.scope.removeChild(part.scope);
      part.scope = mount.scope.addChild(new Component());
      part.controller = new AbortController();
      part.el.empty();
      part.ready = this.renderPart(mount, part);
    }
  }
  private async renderPart(mount: ContentMount, part: RenderPart): Promise<void> {
    const signal = part.controller.signal;
    try {
      if (
        part.registration ||
        (part.kind === ContentKind.CodeTab && getCodeTabApi(part.el.ownerDocument))
      ) {
        part.el.classList.add("mm-plugin-live");
        isolateContentControls(part.el, part.scope);
        const context = this.context(mount, part);
        if (part.registration) {
          part.extension = new RendererMount(part.registration, context, (error) => {
            if (!signal.aborted) {
              part.el.dataset.renderState = "error";
              console.error("mindmap-studio: extension update", error);
            }
          });
          await part.extension.ready;
        } else {
          part.session = await renderHostedCodeTab(
            context,
            part.scope,
            `${mount.target?.id ?? "preview"}:${part.blockIndex}`,
          );
        }
        return;
      }
      const source =
        part.kind === ContentKind.CodeTab ? `\`\`\`\`tab\n${part.source}\`\`\`\`\n` : part.source;
      // No OpenAPI: show the unhandled block as code without invoking an old plugin's independent writer.
      if (part.kind === ContentKind.CodeTab) {
        part.el.createEl("pre").createEl("code", { text: source });
        return;
      }
      if (part.kind === ContentKind.Tikz) {
        await renderTikz(this.app, part.source, part.el, part.sourcePath, part.scope, signal);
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
  /** 每次更新读取最新编辑端口；旧组件信号取消后不能保存或触发尺寸重测。 */
  private context(mount: ContentMount, part: RenderPart): RendererContext {
    const signal = part.controller.signal;
    return {
      container: part.el,
      source: part.source,
      sourcePath: part.sourcePath,
      language: part.language!,
      readOnly: part.readOnly,
      signal,
      onChange: (expected, next) => changeContentBlock(mount.target, part, signal, expected, next),
      changed: () => {
        if (!signal.aborted) {
          mount.target?.changed();
        }
      },
    };
  }
  async prepare(): Promise<void> {
    await Promise.all(
      [...this.mounts.values()].flatMap((mount) =>
        mount.parts.map(async (part) => {
          await part.ready;
          await part.session?.prepare();
          await part.extension?.prepare();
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
      part.extension?.dispose();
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
