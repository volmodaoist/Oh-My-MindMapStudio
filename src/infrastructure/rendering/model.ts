import type { Component } from "obsidian";
import type { CodeTabSession } from "@/src/infrastructure/integrations/code-tab";
import type { RendererMount } from "./extension";
import type { ContentPart } from "./parts";

/** Rendering receives a source-bound edit port; it never writes the Vault directly. */
export interface ContentTarget {
  id: string;
  /** 多文件画布为每个活动正文提供独立来源路径。 */
  sourcePath?(): string | undefined;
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

export interface RenderPart extends ContentPart {
  el: HTMLElement;
  scope: Component;
  controller: AbortController;
  session?: CodeTabSession;
  extension?: RendererMount;
  ready: Promise<void>;
  sourcePath: string;
  readOnly: boolean;
  footnotes: string;
}
export interface ContentMount {
  el: HTMLElement;
  scope: Component;
  controller: AbortController;
  parts: RenderPart[];
  markdown: string;
  target?: ContentTarget;
  presentation?: ContentPresentation;
  ro: ResizeObserver;
  mo: MutationObserver;
  connected: boolean;
}
