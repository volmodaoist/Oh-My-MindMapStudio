/** One canvas-local hover surface; body rendering and source access belong to the caller. */
export class HoverPreview {
  private popup: HTMLElement | null = null;
  private showTimer: number | null = null;
  private hideTimer: number | null = null;
  constructor(
    private parent: HTMLElement,
    private render: (body: HTMLElement, source: string) => void,
    private release: (body: HTMLElement) => void = () => {},
    private className = "mm-footnote-preview",
  ) {}
  private get win(): Window {
    return this.parent.ownerDocument.defaultView!;
  }

  show(anchor: HTMLElement, read: () => string | null): void {
    this.dispose();
    this.showTimer = this.win.setTimeout(() => {
      this.showTimer = null;
      const source = read();
      if (!anchor.isConnected || source === null) {
        return;
      }
      const popup = (this.parent.ownerDocument.defaultView ?? window).createDiv();
      popup.className = `${this.className} markdown-rendered`;
      popup.addEventListener("pointerenter", () => this.cancelHide());
      popup.addEventListener("pointerleave", () => this.hideSoon());
      for (const type of ["pointerdown", "wheel", "keydown", "dblclick"]) {
        popup.addEventListener(type, (event) => event.stopPropagation());
      }
      // Footnote previews are text surfaces, never another link/navigation entry point.
      popup.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          event.stopPropagation();
        },
        true,
      );
      this.popup = popup;
      this.parent.append(popup);
      this.render(popup, source);
      const host = this.parent.getBoundingClientRect();
      const target = anchor.getBoundingClientRect();
      popup.style.maxHeight = `${Math.max(100, Math.min(420, host.height - 16))}px`;
      popup.style.left = `${Math.max(8, Math.min(target.left - host.left, host.width - popup.offsetWidth - 8))}px`;
      const below = target.bottom - host.top + 6;
      popup.style.top = `${Math.max(8, below + popup.offsetHeight < host.height - 8 ? below : target.top - host.top - popup.offsetHeight - 6)}px`;
    }, 140);
  }
  hideSoon(): void {
    if (this.showTimer !== null) {
      this.win.clearTimeout(this.showTimer);
      this.showTimer = null;
    }
    this.cancelHide();
    this.hideTimer = this.win.setTimeout(() => {
      this.hideTimer = null;
      this.invalidate();
    }, 120);
  }
  private cancelHide(): void {
    if (this.hideTimer !== null) {
      this.win.clearTimeout(this.hideTimer);
    }
    this.hideTimer = null;
  }
  /** Rendering may invalidate a visible preview; an already scheduled first hover still reads the latest source. */
  invalidate(): void {
    if (this.popup) {
      this.release(this.popup);
      this.popup.remove();
      this.popup = null;
    }
  }
  dispose(): void {
    if (this.showTimer !== null) {
      this.win.clearTimeout(this.showTimer);
    }
    this.showTimer = null;
    this.cancelHide();
    this.invalidate();
  }
}
