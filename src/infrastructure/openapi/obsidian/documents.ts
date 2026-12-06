import { normalizePath, type App, type TFile } from "obsidian";
import type { MarkdownDocument } from "@/src/domain/document";
import { parseDocument, serializeDocument, type ParseOptions } from "@/src/domain/markdown";
import type { DocumentRegistry } from "@/src/services/document";
import type { DocumentBackend, DocumentSnapshot } from "@/src/infrastructure/openapi/documents";
import {
  assertApiActive,
  MindmapApiError,
  MindmapErrorCode,
} from "@/src/infrastructure/openapi/errors";

/** 组合根提供打开方式和配置；适配层不导入插件主类或功能视图。 */
export interface DocumentApiHost {
  open(file: TFile): Promise<void>;
  isLocked(path: string): boolean;
  options(): ParseOptions;
}

/** 将公开路径映射为稳定文件身份；所有写入仍通过共享 DocumentRegistry。 */
export class ObsidianDocumentBackend implements DocumentBackend {
  constructor(
    private app: App,
    private documents: DocumentRegistry<TFile>,
    private host: DocumentApiHost,
  ) {}

  private file(path: string, signal: AbortSignal): TFile {
    assertApiActive(signal);
    const file = this.app.vault.getFileByPath(normalizePath(path));
    if (!file) {
      throw new MindmapApiError(MindmapErrorCode.NotFound, "找不到笔记：" + path);
    }
    if (file.extension !== "md") {
      throw new MindmapApiError(MindmapErrorCode.UnsupportedFile, "公开 API 只处理 Markdown 笔记");
    }
    return file;
  }

  async open(path: string, signal: AbortSignal): Promise<void> {
    // openAsMindMap 只切换视图，不标记文件或规范化 Markdown。
    await this.host.open(this.file(path, signal));
  }

  private snapshot(file: TFile, markdown: string, document?: MarkdownDocument): DocumentSnapshot {
    return {
      path: file.path,
      markdown,
      document: document ?? parseDocument(markdown, this.host.options()),
      readOnly: this.host.isLocked(file.path),
    };
  }

  async read(path: string, signal: AbortSignal): Promise<DocumentSnapshot> {
    const file = this.file(path, signal);
    const text = this.documents.get(file)?.text ?? (await this.app.vault.read(file));
    assertApiActive(signal);
    // 读取期间另一视图可能已获得会话，始终优先返回最新共享草稿。
    const session = this.documents.get(file);
    return this.snapshot(file, session?.text ?? text, session?.document);
  }

  async updateMarkdown(
    path: string,
    markdown: string,
    expected: string,
    signal: AbortSignal,
  ): Promise<DocumentSnapshot> {
    const file = this.file(path, signal);
    await this.documents.process(file, (current) => {
      assertApiActive(signal);
      if (this.host.isLocked(file.path)) {
        throw new MindmapApiError(MindmapErrorCode.ReadOnly, "导图当前已锁定");
      }
      if (current !== expected) {
        throw new MindmapApiError(MindmapErrorCode.Conflict, "笔记已修改，请读取最新快照后重试");
      }
      return markdown;
    });
    return this.read(file.path, signal);
  }

  updateDocument(
    path: string,
    document: MarkdownDocument,
    expected: string,
    signal: AbortSignal,
  ): Promise<DocumentSnapshot> {
    assertApiActive(signal);
    return this.updateMarkdown(path, serializeDocument(document), expected, signal);
  }

  async subscribe(
    path: string,
    listener: (snapshot: DocumentSnapshot) => void,
    signal: AbortSignal,
  ): Promise<() => void> {
    const file = this.file(path, signal);
    const text = this.documents.get(file)?.text ?? (await this.app.vault.read(file));
    assertApiActive(signal);
    const session = this.documents.attach(file, text);
    const unsubscribe = session.subscribe((change) => {
      listener(this.snapshot(file, change.text, change.document));
    });
    const event = this.app.vault.on("modify", (changed) => {
      if (changed === file) {
        void session
          .refresh(() => this.app.vault.read(file))
          .catch((error) => {
            console.error("mindmap-studio: API document refresh", error);
          });
      }
    });
    let closed = false;
    const cleanup = () => {
      if (closed) {
        return;
      }
      closed = true;
      unsubscribe();
      this.app.vault.offref(event);
      void this.documents.release(file, session).catch((error) => {
        console.error("mindmap-studio: API document release", error);
      });
    };
    try {
      listener(this.snapshot(file, session.text, session.document));
      return cleanup;
    } catch (error) {
      cleanup();
      throw error;
    }
  }
}
