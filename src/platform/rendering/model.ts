/** Rendering receives a source-bound edit port; it never writes the Vault directly. */
export interface ContentTarget {
  id: string;
  read(): string;
  change(expected: string, next: string): Promise<void>;
  readOnly(): boolean;
  changed(): void;
}
