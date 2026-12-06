import { FolderEntryKind } from "@/src/domain/folders/model";
import {
  NodeKind,
  BranchSide,
  AnchorSide,
  RelationLine,
  DocumentBlockKind,
  type MarkdownDocument,
} from "@/src/domain/document";
import { assertApiActive, MindmapErrorCode } from "./errors";
import type { DocumentBackend, DocumentSnapshot } from "./documents";
import { RendererRegistry, type RendererRegistration } from "./renderers";

/** 公开协议版本，成员值保持既有发现协议。 */
export enum ApiVersion {
  V1 = "1.0.0",
}

/** 消费者从运行时 API 获取冻结的枚举值，无需从声明文件导入运行时。 */
export interface MindmapEnums {
  readonly ApiVersion: Readonly<typeof ApiVersion>;
  readonly FolderEntryKind: Readonly<typeof FolderEntryKind>;
  readonly NodeKind: Readonly<typeof NodeKind>;
  readonly BranchSide: Readonly<typeof BranchSide>;
  readonly AnchorSide: Readonly<typeof AnchorSide>;
  readonly RelationLine: Readonly<typeof RelationLine>;
  readonly DocumentBlockKind: Readonly<typeof DocumentBlockKind>;
}

/** 本插件公开能力；基线必须来自 read/subscribe 的 markdown，避免覆盖并发编辑。 */
export interface MindmapApi {
  readonly version: ApiVersion;
  readonly enums: Readonly<MindmapEnums>;
  readonly errorCodes: typeof MindmapErrorCode;
  open(path: string): Promise<void>;
  read(path: string): Promise<DocumentSnapshot>;
  updateMarkdown(path: string, markdown: string, expected: string): Promise<DocumentSnapshot>;
  updateDocument(
    path: string,
    document: MarkdownDocument,
    expected: string,
  ): Promise<DocumentSnapshot>;
  subscribe(path: string, listener: (snapshot: DocumentSnapshot) => void): Promise<() => void>;
  registerRenderer(renderer: RendererRegistration): () => void;
}

/** DOM 发现事件的同步响应；未启用插件时 api 保持 undefined。 */
export interface MindmapApiRequest {
  api?: MindmapApi;
}

/** 公开对象与卸载能力分开；接入方只能使用 api，不能关闭整个宿主。 */
export function createMindmapApi(
  backend: DocumentBackend,
  renderers: RendererRegistry,
): {
  api: MindmapApi;
  dispose(): void;
} {
  const controller = new AbortController();
  const { signal } = controller;
  const cleanups = new Set<() => void>();
  const own = (cleanup: () => void): (() => void) => {
    const release = () => {
      if (cleanups.delete(release)) {
        cleanup();
      }
    };
    cleanups.add(release);
    return release;
  };
  const snapshot = async (result: Promise<DocumentSnapshot>): Promise<DocumentSnapshot> => {
    const value = await result;
    assertApiActive(signal);
    return structuredClone(value);
  };
  const api: MindmapApi = {
    version: ApiVersion.V1,
    enums: Object.freeze({
      ApiVersion: Object.freeze({ ...ApiVersion }),
      FolderEntryKind: Object.freeze({ ...FolderEntryKind }),
      NodeKind: Object.freeze({ ...NodeKind }),
      BranchSide: Object.freeze({ ...BranchSide }),
      AnchorSide: Object.freeze({ ...AnchorSide }),
      RelationLine: Object.freeze({ ...RelationLine }),
      DocumentBlockKind: Object.freeze({ ...DocumentBlockKind }),
    }),
    errorCodes: Object.freeze({ ...MindmapErrorCode }),
    async open(path) {
      assertApiActive(signal);
      await backend.open(path, signal);
      assertApiActive(signal);
    },
    async read(path) {
      assertApiActive(signal);
      return snapshot(backend.read(path, signal));
    },
    async updateMarkdown(path, markdown, expected) {
      assertApiActive(signal);
      return snapshot(backend.updateMarkdown(path, markdown, expected, signal));
    },
    async updateDocument(path, document, expected) {
      assertApiActive(signal);
      return snapshot(backend.updateDocument(path, structuredClone(document), expected, signal));
    },
    async subscribe(path, listener) {
      assertApiActive(signal);
      const cleanup = await backend.subscribe(
        path,
        (value) => {
          if (!signal.aborted) {
            try {
              listener(structuredClone(value));
            } catch (error) {
              console.error("mindmap-studio: API subscriber", error);
            }
          }
        },
        signal,
      );
      if (signal.aborted) {
        cleanup();
        assertApiActive(signal);
      }
      return own(cleanup);
    },
    registerRenderer(renderer) {
      assertApiActive(signal);
      return own(renderers.register(renderer));
    },
  };
  return {
    api,
    dispose() {
      controller.abort();
      for (const cleanup of [...cleanups]) {
        try {
          cleanup();
        } catch (error) {
          console.error("mindmap-studio: API cleanup", error);
        }
      }
      renderers.dispose();
    },
  };
}
