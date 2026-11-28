import type { App, TFile } from "obsidian";
import type { ParseOptions } from "@/src/markdown";
import { DocumentSession } from "./session";
interface Entry {
  session: DocumentSession;
  refs: number;
}
/** TFile identity survives renames; closing the final view releases its document after flushing. */
export class DocumentRegistry {
  private sessions = new Map<TFile, Entry>();
  constructor(
    private app: App,
    private options: () => ParseOptions,
  ) {}
  get(file: TFile): DocumentSession | undefined {
    return this.sessions.get(file)?.session;
  }
  attach(file: TFile, text: string): DocumentSession {
    const entry = this.sessions.get(file) ?? {
      session: new DocumentSession(
        text,
        { process: (update) => this.app.vault.process(file, update) },
        this.options,
      ),
      refs: 0,
    };
    entry.refs++;
    this.sessions.set(file, entry);
    return entry.session;
  }
  async release(file: TFile, session: DocumentSession): Promise<void> {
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
  async process(file: TFile, update: (text: string) => string): Promise<void> {
    const text = this.get(file)?.text ?? (await this.app.vault.read(file));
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
