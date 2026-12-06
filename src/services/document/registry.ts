import { DocumentEditMode } from "@/src/domain/document";
import type { ParseOptions } from "@/src/domain/markdown";
import { DocumentSession } from "./session";
/** 文件身份由宿主提供；对象身份可跨重命名保持稳定，服务不依赖 Vault。 */
export interface DocumentStorage<File> {
  read(file: File): Promise<string>;
  process(file: File, update: (disk: string) => string): Promise<string>;
}

interface Entry {
  session: DocumentSession;
  refs: number;
}
/** 同一文件身份共享会话；最后引用保存后释放，文件路径和宿主读写由 storage 提供。 */
export class DocumentRegistry<File> {
  private sessions = new Map<File, Entry>();
  constructor(
    private storage: DocumentStorage<File>,
    private options: () => ParseOptions,
    private editMode: (file: File) => DocumentEditMode = () => DocumentEditMode.Mindmap,
  ) {}
  get(file: File): DocumentSession | undefined {
    return this.sessions.get(file)?.session;
  }
  attach(file: File, text: string): DocumentSession {
    const entry = this.sessions.get(file) ?? {
      session: new DocumentSession(
        text,
        { process: (update) => this.storage.process(file, update) },
        this.options,
        () => this.editMode(file),
      ),
      refs: 0,
    };
    entry.refs++;
    this.sessions.set(file, entry);
    return entry.session;
  }
  async release(file: File, session: DocumentSession): Promise<void> {
    const entry = this.sessions.get(file);
    if (!entry || entry.session !== session) {
      return;
    }
    entry.refs = Math.max(0, entry.refs - 1);
    await session.flush();
    if (!entry.refs && this.sessions.get(file) === entry) {
      this.sessions.delete(file);
    }
  }
  async process(file: File, update: (text: string) => string): Promise<void> {
    const text = this.get(file)?.text ?? (await this.storage.read(file));
    const session = this.attach(file, text);
    try {
      const baseline = session.text;
      session.submitText(update(baseline), baseline);
      await session.flush();
    } finally {
      await this.release(file, session);
    }
  }
  async flushAll(): Promise<void> {
    await Promise.all([...this.sessions.values()].map((entry) => entry.session.flush()));
  }
}
