import { bladePath } from "./path";
import type { Position } from "@/src/domain/document";

/** 光效位于未缩放的覆盖层；轨迹绘制不参与节点测量与布局。 */
export class StrokeTrail {
  private svg: SVGSVGElement;
  private path: SVGPathElement;
  private core: SVGPathElement;
  private points: (Position & { time: number })[] = [];
  private frame = 0;
  private origin: DOMRect;

  constructor(
    private host: HTMLElement,
    action: string,
  ) {
    const ns = "http://www.w3.org/2000/svg";
    const doc = host.ownerDocument;
    this.origin = host.getBoundingClientRect();
    this.svg = doc.createElementNS(ns, "svg");
    this.svg.classList.add("mm-stroke-trail", `is-${action}`);
    this.path = doc.createElementNS(ns, "path");
    this.core = doc.createElementNS(ns, "path");
    this.path.classList.add("mm-stroke-glow");
    this.core.classList.add("mm-stroke-core");
    // 填充刀刃配柔和外晕，不叠加亮球；尾迹几何与节点布局无关。
    this.svg.append(this.path, this.core);
    host.append(this.svg);
  }

  add(point: Position): void {
    this.points.push({
      x: point.x - this.origin.left,
      y: point.y - this.origin.top,
      time: performance.now(),
    });
    this.paint();
    if (!this.frame) {
      this.frame = this.host.win.requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    this.frame = 0;
    const now = performance.now();
    // 180ms 内的轨迹形成短刀光；停住后整条淡出，不留固定光点。
    while (this.points.length && now - this.points[0].time > 180) {
      this.points.shift();
    }
    this.paint();
    if (this.points.length) {
      this.frame = this.host.win.requestAnimationFrame(() => this.tick());
    }
  }

  private paint(): void {
    this.path.setAttribute("d", bladePath(this.points, 4.5));
    this.core.setAttribute("d", bladePath(this.points, 1.6));
    const last = this.points[this.points.length - 1];
    const fade = last ? Math.max(0, 1 - (performance.now() - last.time) / 180) : 0;
    this.path.style.opacity = String(0.85 * fade);
    this.core.style.opacity = String(fade);
  }

  destroy(fade = false): void {
    if (this.frame) {
      this.host.win.cancelAnimationFrame(this.frame);
    }
    this.frame = 0;
    // 松手提交时播放淡出；取消或关闭视图时立即释放覆盖层。
    if (fade) {
      this.svg.classList.add("is-finished");
      this.host.win.setTimeout(() => this.svg.remove(), 180);
    } else {
      this.svg.remove();
    }
  }
}
