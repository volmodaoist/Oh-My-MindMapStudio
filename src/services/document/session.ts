import { DocumentEditMode } from "@/src/domain/document";
import { contentOnlyDocument } from "@/src/domain/markdown/projection";
import { History } from "@/src/shared/history";
import { createSerialQueue } from "@/src/shared/concurrency";
import { adoptDocumentIds, type MarkdownDocument } from "@/src/domain/document";
import { parseDocument, serializeDocument, type ParseOptions } from "@/src/domain/markdown";
import { mergeExternal } from "@/src/domain/markdown/merge";

export interface DocumentPort {
  process(update: (disk: string) => string): Promise<string>;
}
export interface DocumentChange {
  document: Readonly<MarkdownDocument>;
  text: string;
  revision: number;
  origin?: object;
  recoveredDraft: boolean;
}
/** One file owns one document, history and write queue. Views only submit projected edits. */
export class DocumentSession {
  private current: MarkdownDocument;
  private currentText: string;
  private savedText: string;
  private history = new History();
  private revision = 0;
  private listeners = new Set<(change: DocumentChange) => void>();
  private enqueue = createSerialQueue();
  constructor(
    text: string,
    private port: DocumentPort,
    private options: () => ParseOptions = () => ({}),
    private editMode: () => DocumentEditMode = () => DocumentEditMode.Mindmap,
  ) {
    this.currentText = this.savedText = text;
    this.current = parseDocument(text, options());
  }
  get document(): Readonly<MarkdownDocument> {
    return this.current;
  }
  get text(): string {
    return this.currentText;
  }
  get saved(): string {
    return this.savedText;
  }
  get dirty(): boolean {
    return this.currentText !== this.savedText;
  }
  subscribe(listener: (change: DocumentChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private apply(
    text: string,
    origin?: object,
    recoveredDraft = false,
    identity?: MarkdownDocument,
  ): void {
    const next = parseDocument(text, this.options());
    adoptDocumentIds(identity ?? this.current, next);
    this.current = next;
    this.currentText = text;
    this.revision++;
    const event: DocumentChange = {
      document: this.current,
      text,
      revision: this.revision,
      origin,
      recoveredDraft,
    };
    for (const listener of this.listeners) {
      listener(event);
    }
  }
  /** An origin baseline prevents a stale view from replacing edits made in another view. */
  submit(document: MarkdownDocument, baseline: string, origin?: object): boolean {
    const candidate = serializeDocument(document);
    return this.submitText(candidate, baseline, origin, document);
  }
  submitText(
    candidate: string,
    baseline = this.currentText,
    origin?: object,
    identity?: MarkdownDocument,
  ): boolean {
    if (this.editMode() === DocumentEditMode.ContentOnly && candidate !== baseline) {
      const previous =
        baseline === this.currentText ? this.current : parseDocument(baseline, this.options());
      const projected = parseDocument(candidate, this.options());
      adoptDocumentIds(identity ?? previous, projected);
      candidate = serializeDocument(contentOnlyDocument(projected, previous));
    }
    if (candidate === baseline) {
      return false;
    }
    const next =
      baseline === this.currentText
        ? candidate
        : mergeExternal(baseline, candidate, this.currentText);
    if (next === null) {
      this.history.push(candidate);
      this.apply(this.currentText, undefined, true);
      return false;
    }
    if (next === this.currentText) {
      return false;
    }
    this.history.push(this.currentText);
    this.apply(next, next === candidate ? origin : undefined, false, identity);
    return true;
  }
  /** External disk is authoritative; a pending draft remains one recoverable undo snapshot. */
  receiveDisk(text: string): void {
    if (text === this.currentText) {
      this.savedText = text;
      return;
    }
    if (text === this.savedText) {
      return;
    }
    const draft = this.currentText;
    const dirty = this.dirty;
    this.savedText = text;
    this.history.reset();
    if (dirty) {
      this.history.push(draft);
    }
    this.apply(text, undefined, dirty);
  }
  undo(): boolean {
    const text = this.history.undo(this.currentText);
    if (text === null) {
      return false;
    }
    this.apply(text);
    return true;
  }
  redo(): boolean {
    const text = this.history.redo(this.currentText);
    if (text === null) {
      return false;
    }
    this.apply(text);
    return true;
  }
  reparse(): void {
    this.apply(this.currentText);
  }
  /** Read after queued writes so their modify notifications cannot discard a newer draft. */
  refresh(read: () => Promise<string>): Promise<void> {
    return this.enqueue(async () => {
      this.receiveDisk(await read());
    });
  }
  flush(): Promise<void> {
    return this.enqueue(async () => {
      while (this.dirty) {
        const draft = this.currentText;
        const baseline = this.savedText;
        let external: string | undefined;
        await this.port.process((disk) => {
          if (disk !== baseline && disk !== draft) {
            external = disk;
            return disk;
          }
          return draft;
        });
        if (external !== undefined) {
          this.receiveDisk(external);
          return;
        }
        this.savedText = draft;
      }
    });
  }
}
