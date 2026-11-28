/** Rendering receives a source-bound edit port; it never writes the Vault directly. */
export interface ContentTarget {
  id: string;
  read(): string;
  change(expected: string, next: string): Promise<void>;
  readOnly(): boolean;
  changed(): void;
}

/** Document-wide display context is read-only and separate from the node's edit port. */
export interface ContentPresentation {
  footnotes(markdown: string): string;
  onRendered(root: HTMLElement, markdown: string): void;
}
