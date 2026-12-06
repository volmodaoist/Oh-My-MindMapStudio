import { createSerialQueue } from "@/src/shared/concurrency";
import {
  FolderWorkspaceVersion,
  renamedPath,
  type FolderWorkspaceData,
} from "@/src/domain/folders";

export const FOLDER_WORKSPACE_FILE = ".oh-my-mindmap-studio.json";
export interface FolderWorkspaceStorage {
  exists(path: string): Promise<boolean>;
  read(path: string): Promise<string>;
  write(path: string, data: string): Promise<void>;
}
/** 快捷方式共用一个 vault 隐藏文件；每次变更重新读取，写入串行执行。 */
export class FolderWorkspace {
  private enqueue = createSerialQueue();
  private listeners = new Set<() => void>();
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  constructor(private storage: FolderWorkspaceStorage) {}
  async read(): Promise<FolderWorkspaceData> {
    if (!(await this.storage.exists(FOLDER_WORKSPACE_FILE))) {
      return { version: FolderWorkspaceVersion.V1, shortcuts: [] };
    }
    const value: unknown = JSON.parse(await this.storage.read(FOLDER_WORKSPACE_FILE));
    if (!value || typeof value !== "object") {
      throw new Error("文件夹导图配置格式不正确。");
    }
    const data = value as FolderWorkspaceData;
    if (
      data.version !== FolderWorkspaceVersion.V1 ||
      !Array.isArray(data.shortcuts) ||
      data.shortcuts.some(
        (s) =>
          !s ||
          typeof s.id !== "string" ||
          typeof s.folder !== "string" ||
          typeof s.target !== "string",
      )
    ) {
      throw new Error("文件夹导图配置格式或版本不受支持，未覆盖原文件。");
    }
    return data;
  }
  private update(change: (data: FolderWorkspaceData) => boolean): Promise<void> {
    return this.enqueue(async () => {
      const data = await this.read();
      if (change(data)) {
        await this.storage.write(FOLDER_WORKSPACE_FILE, JSON.stringify(data, null, 2) + "\n");
        for (const listener of this.listeners) {
          listener();
        }
      }
    });
  }
  add(folder: string, target: string): Promise<void> {
    return this.update((data) => {
      if (data.shortcuts.some((s) => s.folder === folder && s.target === target)) {
        return false;
      }
      data.shortcuts.push({ id: crypto.randomUUID(), folder, target });
      return true;
    });
  }
  moveShortcut(id: string, folder: string): Promise<void> {
    return this.update((data) => {
      const shortcut = data.shortcuts.find((s) => s.id === id);
      if (!shortcut || shortcut.folder === folder) {
        return false;
      }
      if (
        data.shortcuts.some(
          (s) => s.id !== id && s.folder === folder && s.target === shortcut.target,
        )
      ) {
        throw new Error("该目录已经存在此快捷方式。");
      }
      shortcut.folder = folder;
      return true;
    });
  }
  /** 恢复快捷方式身份，供文件夹文档撤销使用。 */
  put(id: string, folder: string, target: string): Promise<void> {
    return this.update((data) => {
      const previous = data.shortcuts.find((shortcut) => shortcut.id === id);
      if (previous?.folder === folder && previous.target === target) {
        return false;
      }
      if (previous) {
        previous.folder = folder;
        previous.target = target;
      } else {
        if (
          data.shortcuts.some(
            (shortcut) => shortcut.folder === folder && shortcut.target === target,
          )
        ) {
          throw Error("该目录已经存在此快捷方式。");
        }
        data.shortcuts.push({ id, folder, target });
      }
      return true;
    });
  }
  remove(id: string): Promise<void> {
    return this.update((data) => {
      const count = data.shortcuts.length;
      data.shortcuts = data.shortcuts.filter((s) => s.id !== id);
      return data.shortcuts.length !== count;
    });
  }
  renamed(before: string, after: string): Promise<void> {
    return this.update((data) => {
      let changed = false;
      for (const s of data.shortcuts) {
        const folder = renamedPath(s.folder, before, after);
        const target = renamedPath(s.target, before, after);
        changed ||= s.folder !== folder || s.target !== target;
        s.folder = folder;
        s.target = target;
      }
      return changed;
    });
  }
}
