import { TFile, TFolder, type App } from "obsidian";
import { FolderEntryKind, folderSidecarPath, renamedPath } from "@/src/domain/folders";
import { FolderOperationKind, type FolderOperation } from "@/src/domain/folders/operations";
import type { FolderRepository } from "@/src/services/folders/repository";
import type { FolderWorkspace } from "@/src/services/folders";
import type { DocumentRegistry } from "@/src/services/document";
import { folderEntries } from "@/src/infrastructure/repositories/files/folder-map";

interface ArchivedEntry {
  path: string;
  folder: boolean;
  data?: ArrayBuffer;
}
/** Vault 是目录事实源；隐藏伴生 Markdown 仅保存节点元信息。 */
export class ObsidianFolderRepository implements FolderRepository {
  private archives = new Map<string, ArchivedEntry[]>();
  private metadataRoot: string;
  constructor(
    private app: App,
    private root: TFolder,
    private workspace: FolderWorkspace,
    private documents: DocumentRegistry<TFile>,
  ) {
    this.metadataRoot = root.path;
  }
  get path(): string {
    return this.root.path;
  }
  async snapshot(): Promise<Awaited<ReturnType<FolderRepository["snapshot"]>>> {
    const snapshot = await folderEntries(this.app, this.path, this.workspace);
    return {
      ...snapshot,
      occupied: new Set(this.app.vault.getAllLoadedFiles().map((file) => file.path)),
    };
  }
  private metadataPath(): string {
    return folderSidecarPath(
      this.path,
      this.path === "/" ? this.app.vault.getName() : this.root.name,
    );
  }
  async readMetadata(): Promise<string> {
    const path = this.metadataPath();
    if (this.metadataRoot !== this.path) {
      const old = folderSidecarPath(this.metadataRoot, this.metadataRoot.split("/").pop()!);
      const relocated = renamedPath(old, this.metadataRoot, this.path);
      if (
        relocated !== path &&
        (await this.app.vault.adapter.exists(relocated)) &&
        !(await this.app.vault.adapter.exists(path))
      ) {
        await this.app.vault.adapter.rename(relocated, path);
      }
      this.metadataRoot = this.path;
    }
    return (await this.app.vault.adapter.exists(path)) ? this.app.vault.adapter.read(path) : "";
  }
  async processMetadata(update: (disk: string) => string): Promise<string> {
    const disk = await this.readMetadata();
    const path = this.metadataPath();
    const next = update(disk);
    if (next !== disk) {
      await this.app.vault.adapter.write(path, next);
    }
    return next;
  }
  private async archive(path: string): Promise<ArchivedEntry[]> {
    const entry = this.app.vault.getAbstractFileByPath(path);
    if (!entry) {
      throw Error("文件节点不存在。");
    }
    const paths = [entry.path];
    const archive: ArchivedEntry[] = [];
    for (let index = 0; index < paths.length; index++) {
      const path = paths[index];
      const stat = await this.app.vault.adapter.stat(path);
      if (stat?.type === "folder") {
        const children = await this.app.vault.adapter.list(path);
        paths.push(...children.folders, ...children.files);
        archive.push({ path, folder: true });
      } else {
        archive.push({ path, folder: false, data: await this.app.vault.adapter.readBinary(path) });
      }
    }
    return archive;
  }
  private async restore(archive: ArchivedEntry[]): Promise<void> {
    for (const entry of archive) {
      if (await this.app.vault.adapter.exists(entry.path)) {
        throw Error("恢复目标已存在，未覆盖文件。");
      }
      if (entry.folder) {
        await this.app.vault.adapter.mkdir(entry.path);
      } else {
        await this.app.vault.adapter.writeBinary(entry.path, entry.data!);
      }
    }
  }
  /** 所有目标先校验；按计划执行，失败时逆序恢复已经完成的文件步骤。 */
  async execute(operations: FolderOperation[]): Promise<void> {
    const occupied = new Set(this.app.vault.getAllLoadedFiles().map((file) => file.path));
    for (const operation of operations) {
      if (operation.entryKind === FolderEntryKind.Shortcut) {
        continue;
      }
      if (operation.kind === FolderOperationKind.Create) {
        if (occupied.has(operation.path)) {
          throw Error("目标已存在，未覆盖文件。");
        }
        occupied.add(operation.path);
      } else if (operation.kind === FolderOperationKind.Rename) {
        if (!occupied.has(operation.path) || occupied.has(operation.destination!)) {
          throw Error("移动目标已存在或源文件已变化。");
        }
        for (const path of [...occupied]) {
          occupied.delete(path);
          occupied.add(renamedPath(path, operation.path, operation.destination!));
        }
      }
    }
    const recovery: (() => Promise<void>)[] = [];
    const restored = new Set<string>();
    try {
      for (const operation of operations) {
        if (operation.entryKind === FolderEntryKind.Shortcut) {
          const previous = (await this.workspace.read()).shortcuts.find(
            (shortcut) => shortcut.id === operation.shortcutId,
          );
          recovery.push(async () => {
            if (previous) {
              await this.workspace.put(previous.id, previous.folder, previous.target);
            } else {
              await this.workspace.remove(operation.shortcutId!);
            }
          });
          if (operation.kind === FolderOperationKind.Trash) {
            await this.workspace.remove(operation.shortcutId!);
          } else if (operation.destination) {
            await this.workspace.put(operation.shortcutId!, operation.destination, operation.path);
          }
          continue;
        }
        if (operation.kind === FolderOperationKind.Create) {
          if (restored.has(operation.path)) {
            continue;
          }
          const archive = this.archives.get(operation.path);
          if (archive) {
            await this.restore(archive);
            archive.forEach((entry) => restored.add(entry.path));
          } else if (operation.entryKind === FolderEntryKind.Folder) {
            await this.app.vault.createFolder(operation.path);
          } else {
            await this.app.vault.create(operation.path, "");
          }
          recovery.push(async () => {
            const entry = this.app.vault.getAbstractFileByPath(operation.path);
            if (entry) {
              await this.app.fileManager.trashFile(entry);
            }
          });
        } else if (operation.kind === FolderOperationKind.Rename) {
          const entry = this.app.vault.getAbstractFileByPath(operation.path)!;
          await this.app.fileManager.renameFile(entry, operation.destination!);
          recovery.push(async () => {
            await this.app.fileManager.renameFile(entry, operation.path);
            await this.workspace.renamed(operation.destination!, operation.path);
          });
          await this.workspace.renamed(operation.path, operation.destination!);
        } else if (operation.kind === FolderOperationKind.Trash) {
          const archive = await this.archive(operation.path);
          const entry = this.app.vault.getAbstractFileByPath(operation.path)!;
          await this.app.fileManager.trashFile(entry);
          this.archives.set(operation.path, archive);
          recovery.push(() => this.restore(archive));
        }
      }
    } catch (error) {
      const failures: unknown[] = [];
      for (const recover of recovery.reverse()) {
        try {
          await recover();
        } catch (failure) {
          failures.push(failure);
        }
      }
      if (failures.length) {
        throw Error(`文件操作失败，部分恢复失败：${[error, ...failures].map(String).join("；")}`);
      }
      throw error;
    }
  }
  async readBody(path: string): Promise<string> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile) || file.extension !== "md") {
      throw Error("只有 Markdown 文件节点支持正文编辑。");
    }
    return this.documents.get(file)?.text ?? this.app.vault.read(file);
  }
  async updateBody(path: string, content: string, baseline: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile) || file.extension !== "md") {
      throw Error("只有 Markdown 文件节点支持正文编辑。");
    }
    await this.documents.process(file, (text) => {
      if (text !== baseline) {
        throw Error("笔记正文已经更新，请重新打开后编辑。");
      }
      return content;
    });
  }
}
