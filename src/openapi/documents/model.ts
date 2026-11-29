import type { MarkdownDocument } from "@/src/domain/document";

/** 独立快照；markdown 是本次更新的并发基线，document 沿用 text/source/attrs。 */
export interface DocumentSnapshot {
  path: string;
  markdown: string;
  document: MarkdownDocument;
  readOnly: boolean;
}

/** 宿主后端负责文件身份、锁定和共享会话；公开层不依赖 Vault 或 Canvas。 */
export interface DocumentBackend {
  open(path: string, signal: AbortSignal): Promise<void>;
  read(path: string, signal: AbortSignal): Promise<DocumentSnapshot>;
  updateMarkdown(
    path: string,
    markdown: string,
    expected: string,
    signal: AbortSignal,
  ): Promise<DocumentSnapshot>;
  updateDocument(
    path: string,
    document: MarkdownDocument,
    expected: string,
    signal: AbortSignal,
  ): Promise<DocumentSnapshot>;
  subscribe(
    path: string,
    listener: (snapshot: DocumentSnapshot) => void,
    signal: AbortSignal,
  ): Promise<() => void>;
}
