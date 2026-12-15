import type { Plugin } from "obsidian";
import type { MindmapApi, MindmapApiRequest } from "@/src/infrastructure/openapi";

declare global {
  interface DocumentEventMap {
    "oh-my-mindmap-studio:api": CustomEvent<MindmapApiRequest>;
  }
}

/** 用标准 DOM 事件发现契约，兼顾已打开与新建的弹出窗口；关闭窗口时释放监听。 */
export function registerMindmapApi(plugin: Plugin, api: MindmapApi): void {
  const documents = new Map<Document, (event: CustomEvent<MindmapApiRequest>) => void>();
  const bind = (doc: Document) => {
    if (documents.has(doc)) {
      return;
    }
    const listener = (event: CustomEvent<MindmapApiRequest>) => {
      if (event.detail) {
        event.detail.api = api;
      }
    };
    documents.set(doc, listener);
    doc.addEventListener("oh-my-mindmap-studio:api", listener);
  };
  const release = (doc: Document) => {
    const listener = documents.get(doc);
    if (listener) {
      doc.removeEventListener("oh-my-mindmap-studio:api", listener);
      documents.delete(doc);
    }
  };
  bind(document);
  plugin.app.workspace.iterateAllLeaves((leaf) => bind(leaf.view.containerEl.ownerDocument));
  plugin.registerEvent(
    plugin.app.workspace.on("window-open", (_workspaceWindow, win) => bind(win.document)),
  );
  plugin.registerEvent(
    plugin.app.workspace.on("window-close", (_workspaceWindow, win) => release(win.document)),
  );
  plugin.register(() => {
    for (const doc of [...documents.keys()]) {
      release(doc);
    }
  });
}
