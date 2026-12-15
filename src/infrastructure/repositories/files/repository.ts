import type { App, TFile } from "obsidian";
import type { FileRepository } from "@/src/services/files";

/** 真实 Vault 文件与附件实现；磁盘读取用于服务同步外部变更。 */
export class ObsidianFileRepository implements FileRepository<TFile> {
  constructor(private app: App) {}
  read(file: TFile): Promise<string> {
    return this.app.vault.read(file);
  }
  readBinary(file: TFile): Promise<ArrayBuffer> {
    return this.app.vault.readBinary(file);
  }
  create(path: string, content: string | ArrayBuffer): Promise<TFile> {
    return typeof content === "string"
      ? this.app.vault.create(path, content)
      : this.app.vault.createBinary(path, content);
  }
  attachmentPath(name: string, sourcePath: string): Promise<string> {
    return this.app.fileManager.getAvailablePathForAttachment(name, sourcePath);
  }
  setProperty(file: TFile, key: string, value: string): Promise<void> {
    // 原生属性编辑是宿主文档操作；Vault 通知已打开会话同步结果。
    return this.app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) => {
      frontmatter[key] = value;
    });
  }
}
