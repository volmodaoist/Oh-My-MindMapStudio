import type { Position } from "@/src/domain/document";
import type { HitSegment } from "@/src/domain/mindmap/geometry";
import { nodeSlices } from "./slices";

/** 视觉动作不等于文档操作；真实折叠/删除由画布同步提交。 */
export enum NodeEffectKind {
  Collapse = "collapse",
  Slice = "slice",
}
export interface NodeSnapshot {
  id: string;
  clone: HTMLElement;
  rect: { x: number; y: number; w: number; h: number };
  screen: { x: number; y: number; w: number; h: number };
}
export interface NodeEffect {
  kind: NodeEffectKind;
  destination: Position;
  cut?: HitSegment;
}

/**
 * 节点快照在未缩放覆盖层播放，既不阻塞保存，也不参与布局或命中。
 * 最多复制 80 个可见节点；相机变化、换文档、下一次手势和销毁都会取消动效。
 */
export class NodeStrokeEffects {
  private layer: HTMLElement | null = null;
  private animations = new Set<Animation>();
  private camera = "";
  constructor(private host: HTMLElement) {}

  capture(elements: Iterable<{ id: string; element: HTMLElement }>): NodeSnapshot[] {
    if (this.host.win.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return [];
    }
    const host = this.host.getBoundingClientRect();
    const snapshots: NodeSnapshot[] = [];
    for (const { id, element } of elements) {
      const r = element.getBoundingClientRect();
      if (
        r.width <= 0 ||
        r.height <= 0 ||
        r.right < host.left ||
        r.left > host.right ||
        r.bottom < host.top ||
        r.top > host.bottom
      ) {
        continue;
      }
      const clone = element.cloneNode(true) as HTMLElement;
      clone.classList.remove("is-selected", "is-stroke-fold", "is-stroke-delete");
      clone.inert = true;
      clone.setAttribute("aria-hidden", "true");
      const style = this.host.win.getComputedStyle(element);
      Object.assign(clone.style, {
        position: "absolute",
        left: "0",
        top: "0",
        margin: "0",
        width: `${element.offsetWidth}px`,
        height: `${element.offsetHeight}px`,
        transform: `scale(${r.width / element.offsetWidth})`,
        transformOrigin: "0 0",
        fontSize: style.fontSize,
        fontFamily: style.fontFamily,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
        color: style.color,
      });
      snapshots.push({
        id,
        clone,
        rect: { x: r.left - host.left, y: r.top - host.top, w: r.width, h: r.height },
        screen: { x: r.left, y: r.top, w: r.width, h: r.height },
      });
      if (snapshots.length === 80) {
        break;
      }
    }
    return snapshots;
  }

  play(snapshots: readonly NodeSnapshot[], effects: ReadonlyMap<string, NodeEffect>): void {
    this.clear();
    if (!snapshots.length) {
      return;
    }
    this.layer = this.host.createDiv({ cls: "mm-stroke-effects" });
    for (const snapshot of snapshots) {
      const effect = effects.get(snapshot.id);
      if (!effect) {
        continue;
      }
      if (effect.kind === NodeEffectKind.Slice) {
        const { polygons, normal } = nodeSlices(snapshot.screen, effect.cut);
        polygons.forEach((polygon, index) => {
          if (polygon.length < 3) {
            return;
          }
          const piece = this.piece(snapshot, true);
          piece.style.clipPath = `polygon(${polygon.map((point) => `${point.x.toFixed(2)}px ${point.y.toFixed(2)}px`).join(",")})`;
          const sign = index ? -1 : 1;
          const distance = Math.min(96, Math.max(42, snapshot.rect.w / 3));
          const dx = normal.x * sign * distance;
          const dy = normal.y * sign * distance;
          this.animate(
            piece,
            [
              { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
              {
                transform: `translate(${dx * 0.45}px,${dy * 0.45 - 18}px) rotate(${sign * 9}deg)`,
                opacity: 1,
                offset: 0.35,
              },
              {
                transform: `translate(${dx}px,${dy + 72}px) rotate(${sign * 22}deg) scale(.82)`,
                opacity: 0,
              },
            ],
            380,
          );
        });
      } else {
        const piece = this.piece(snapshot, false);
        const dx = effect.destination.x - snapshot.rect.x - snapshot.rect.w / 2;
        const dy = effect.destination.y - snapshot.rect.y - snapshot.rect.h / 2;
        this.animate(
          piece,
          [
            { transform: "translate(0,0) scale(1)", opacity: 1 },
            { transform: `translate(${dx}px,${dy}px) scale(.06)`, opacity: 0 },
          ],
          260,
        );
      }
    }
    if (!this.animations.size) {
      this.clear();
    }
  }

  private piece(snapshot: NodeSnapshot, slice: boolean): HTMLElement {
    const piece = this.layer!.createDiv({ cls: "mm-stroke-piece" });
    piece.dataset.effect = slice ? NodeEffectKind.Slice : NodeEffectKind.Collapse;
    Object.assign(piece.style, {
      left: `${snapshot.rect.x}px`,
      top: `${snapshot.rect.y}px`,
      width: `${snapshot.rect.w}px`,
      height: `${snapshot.rect.h}px`,
    });
    piece.append(snapshot.clone.cloneNode(true));
    return piece;
  }

  private animate(piece: HTMLElement, frames: Keyframe[], duration: number): void {
    const animation = piece.animate(frames, {
      duration,
      easing: "cubic-bezier(.3,0,.7,1)",
      fill: "forwards",
    });
    this.animations.add(animation);
    const release = () => {
      piece.remove();
      if (this.animations.delete(animation) && !this.animations.size) {
        this.layer?.remove();
        this.layer = null;
      }
    };
    void animation.finished.then(release, release);
  }

  setCamera(x: number, y: number, scale: number): void {
    const camera = `${x}:${y}:${scale}`;
    if (this.camera !== camera) {
      this.clear();
      this.camera = camera;
    }
  }

  clear(): void {
    for (const animation of this.animations) {
      animation.cancel();
    }
    this.animations.clear();
    this.layer?.remove();
    this.layer = null;
  }

  dispose(): void {
    this.clear();
  }
}
