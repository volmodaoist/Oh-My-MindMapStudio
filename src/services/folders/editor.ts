import { mergeExternal } from "@/src/domain/markdown/merge";
import type { MarkdownDocument } from "@/src/domain/document";
import {
  folderNodes,
  normalizeFolderEdit,
  synchronizeFolderDocument,
  rebindFolderPaths,
  type FolderLink,
  type FolderEntry,
} from "@/src/domain/folders";
import { planFolderOperations } from "@/src/domain/folders/operations";
import { parseDocument, serializeDocument } from "@/src/domain/markdown";
import { DocumentSession } from "@/src/services/document";
import { createSerialQueue } from "@/src/shared/concurrency";
import type { FolderRepository } from "./repository";

/** 文件夹编辑用例：共用权威 Markdown 会话，目录事实通过 Repository 回写。 */
export class FolderEditor {
  private enqueue = createSerialQueue();
  private session: DocumentSession | null = null;
  private links: FolderLink[] = [];
  private entries: FolderEntry[] = [];
  get displayEntries(): FolderEntry[] {
    return this.entries;
  }
  private listeners = new Set<() => void>();
  constructor(private repository: FolderRepository) {}
  get path(): string {
    return this.repository.path;
  }
  get document(): Readonly<MarkdownDocument> | null {
    return this.session?.document ?? null;
  }
  get referenceLinks(): FolderLink[] {
    return this.links;
  }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
  refresh(): Promise<void> {
    return this.enqueue(async () => {
      const snapshot = await this.repository.snapshot();
      const metadata = await this.repository.readMetadata();
      if (!this.session) {
        const previous = metadata.trim() ? parseDocument(metadata) : undefined;
        const text = serializeDocument(synchronizeFolderDocument(snapshot.entries, previous));
        this.session = new DocumentSession(text, {
          process: (update) => this.repository.processMetadata(update),
        });
        // Opening a folder establishes its metadata sidecar, including stable node IDs.
        if (text !== metadata) {
          await this.repository.processMetadata(() => text);
        }
      } else {
        this.session.receiveDisk(metadata);
        const document = synchronizeFolderDocument(
          snapshot.entries,
          structuredClone(this.session.document),
        );
        this.session.submit(document, this.session.text, this);
        await this.session.flush();
      }
      this.links = snapshot.links;
      this.entries = snapshot.entries;
      this.emit();
    });
  }
  /** 校验完整候选再操作文件；成功后提交同一权威会话，不接受旧视图覆盖。 */
  submit(candidate: MarkdownDocument, baseline: string): Promise<void> {
    return this.enqueue(async () => {
      const session = this.session;
      if (!session) {
        throw Error("目录尚未加载。");
      }
      if (session.text !== baseline) {
        const merged = mergeExternal(baseline, serializeDocument(candidate), session.text);
        if (merged === null) {
          throw Error("目录已发生变化，请重试本次操作。");
        }
        candidate = parseDocument(merged);
        baseline = session.text;
      }
      const snapshot = await this.repository.snapshot();
      const document = normalizeFolderEdit(candidate, session.document, snapshot.occupied);
      await this.repository.execute(planFolderOperations(session.document, document));
      session.submit(document, baseline, this);
      await session.flush();
      this.emit();
    });
  }
  get text(): string {
    return this.session?.text ?? "";
  }
  /** 文档会话提供历史目标；文件计划成功后才把撤销结果通知视图。 */
  history(redo = false): Promise<void> {
    return this.enqueue(async () => {
      const session = this.session;
      if (!session) {
        return;
      }
      const previous = structuredClone(session.document);
      const changed = redo ? session.redo() : session.undo();
      if (!changed) {
        return;
      }
      try {
        await this.repository.execute(planFolderOperations(previous, session.document));
        await session.flush();
      } catch (error) {
        if (redo) {
          session.undo();
        } else {
          session.redo();
        }
        throw error;
      }
      this.emit();
    });
  }
  renamed(before: string, after: string): Promise<void> {
    return this.enqueue(async () => {
      if (!this.session) {
        return;
      }
      const document = structuredClone(this.session.document);
      rebindFolderPaths(document, before, after);
      this.session.submit(document, this.session.text, this);
      await this.session.flush();
    });
  }
  readBody(id: string): Promise<string> {
    const node =
      this.document && folderNodes(this.document).find((node) => node.data.attrs.id === id);
    if (!node?.data.attrs.path) {
      return Promise.reject(Error("文件节点不存在。"));
    }
    return this.repository.readBody(node.data.attrs.path);
  }
  updateBody(id: string, content: string, baseline: string): Promise<void> {
    const node =
      this.document && folderNodes(this.document).find((node) => node.data.attrs.id === id);
    if (!node?.data.attrs.path) {
      return Promise.reject(Error("文件节点不存在。"));
    }
    return this.repository.updateBody(node.data.attrs.path, content, baseline);
  }
}
