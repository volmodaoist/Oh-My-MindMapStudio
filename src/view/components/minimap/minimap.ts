import type { LayoutResult } from "@/src/domain/mindmap/layout";
import { fitMiniMap, miniMapViewport, worldFromMiniMap, type MapTransform } from "./geometry";

type Viewport = { tx: number; ty: number; k: number; cw?: number; ch?: number };
/** Local navigation view: content changes redraw once; panning only moves the viewport overlay. */
export class MiniMap {
  readonly el: HTMLElement;
  private image: HTMLCanvasElement;
  private indicator: HTMLElement;
  private scene: LayoutResult | null = null;
  private viewport: Viewport = { tx: 0, ty: 0, k: 1 };
  private transform: MapTransform = { scale: 1, x: 0, y: 0 };
  private observer: ResizeObserver;
  private pointer: number | null = null;

  constructor(
    container: HTMLElement,
    private center: (point: { x: number; y: number }) => void,
    label: string,
  ) {
    const doc = container.ownerDocument;
    this.el = container.createDiv();
    this.el.className = "mm-minimap";
    this.el.setAttribute("aria-label", label);
    this.image = this.el.createEl("canvas");
    this.indicator = this.el.createDiv();
    this.indicator.className = "mm-minimap-viewport";
    this.el.append(this.image, this.indicator);
    container.append(this.el);
    this.el.addEventListener("pointerdown", this.down);
    this.el.addEventListener("pointermove", this.move);
    this.el.addEventListener("pointerup", this.up);
    this.el.addEventListener("pointercancel", this.up);
    this.observer = new doc.defaultView!.ResizeObserver(() => this.draw());
    this.observer.observe(this.el);
  }
  updateScene(scene: LayoutResult): void {
    this.scene = scene;
    this.draw();
  }
  updateViewport(view: Viewport): void {
    this.viewport = view;
    this.paintViewport();
  }
  destroy(): void {
    this.observer.disconnect();
    this.el.remove();
  }
  private down = (ev: PointerEvent): void => {
    if (ev.button !== 0) {
      return;
    }
    ev.stopPropagation();
    ev.preventDefault();
    this.pointer = ev.pointerId;
    this.el.setPointerCapture(ev.pointerId);
    this.navigate(ev);
  };
  private move = (ev: PointerEvent): void => {
    if (ev.pointerId === this.pointer) {
      ev.stopPropagation();
      this.navigate(ev);
    }
  };
  private up = (ev: PointerEvent): void => {
    if (ev.pointerId === this.pointer) {
      this.pointer = null;
    }
  };
  private navigate(ev: PointerEvent): void {
    if (!this.scene) {
      return;
    }
    const bounds = this.el.getBoundingClientRect();
    this.center(
      worldFromMiniMap(ev.clientX - bounds.left, ev.clientY - bounds.top, this.transform),
    );
  }
  private draw(): void {
    const scene = this.scene;
    const width = this.el.clientWidth;
    const height = this.el.clientHeight;
    if (!scene || !width || !height) {
      return;
    }
    this.transform = fitMiniMap(scene.bounds, width, height);
    const win = this.el.ownerDocument.defaultView!;
    const ratio = Math.min(2, win.devicePixelRatio || 1);
    this.image.width = Math.round(width * ratio);
    this.image.height = Math.round(height * ratio);
    const ctx = this.image.getContext("2d");
    if (!ctx) {
      return;
    }
    const style = win.getComputedStyle(this.el);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.translate(this.transform.x, this.transform.y);
    ctx.scale(this.transform.scale, this.transform.scale);
    ctx.strokeStyle = style.getPropertyValue("--text-faint").trim() || "#888";
    ctx.lineWidth = 1 / this.transform.scale;
    ctx.beginPath();
    for (const placed of scene.placed.values()) {
      const parent = placed.node.parent && scene.placed.get(placed.node.parent.id);
      if (!parent || placed.node.float) {
        continue;
      }
      ctx.moveTo(parent.x + parent.w / 2, parent.y + parent.h / 2);
      ctx.lineTo(placed.x + placed.w / 2, placed.y + placed.h / 2);
    }
    ctx.stroke();
    ctx.fillStyle = style.getPropertyValue("--interactive-accent").trim() || "#7862e3";
    for (const p of scene.placed.values()) {
      ctx.fillRect(p.x, p.y, p.w, Math.max(p.h, 2 / this.transform.scale));
    }
    this.paintViewport();
  }
  private paintViewport(): void {
    const r = miniMapViewport(
      this.viewport,
      this.transform,
      this.el.clientWidth,
      this.el.clientHeight,
    );
    Object.assign(this.indicator.style, {
      left: `${r.x}px`,
      top: `${r.y}px`,
      width: `${r.w}px`,
      height: `${r.h}px`,
    });
  }
}
