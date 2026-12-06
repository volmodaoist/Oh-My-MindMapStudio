import type { FolderEntry, FolderLink } from "@/src/domain/folders";
import type { FolderOperation } from "@/src/domain/folders/operations";

/** 应用服务定义文件端口；具体 Vault 与伴生文件实现属于 Infrastructure。 */
export interface FolderRepository {
  readonly path: string;
  snapshot(): Promise<{ entries: FolderEntry[]; links: FolderLink[]; occupied: Set<string> }>;
  readMetadata(): Promise<string>;
  processMetadata(update: (disk: string) => string): Promise<string>;
  /** 执行前整体校验；失败时恢复已经执行的步骤并抛出错误。 */
  execute(operations: FolderOperation[]): Promise<void>;
  readBody(path: string): Promise<string>;
  updateBody(path: string, content: string, baseline: string): Promise<void>;
}
