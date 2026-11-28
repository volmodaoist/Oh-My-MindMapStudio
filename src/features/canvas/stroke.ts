import type { MindNode } from "@/src/engine/nodes";

/** 屏幕坐标中的采样点；命中检测和光效共用同一坐标系。 */
export interface StrokePoint {
  x: number;
  y: number;
}

/** 手势开始时记录的可操作节点矩形，不随轨迹预览修改布局。 */
export interface StrokeTarget {
  /** 被轨迹划过的矩形身份，用于去重跨网格的候选。 */
  id: string;
  /** 实际操作的节点；叶子节点的折叠目标是父节点。省略时与 id 相同。 */
  targetId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 操作在按下右键时确定；值同时用于选择对应的 CSS 光效。 */
export enum StrokeAction {
  Fold = "fold",
  Delete = "delete",
}

/** Cmd/Ctrl 选择删除，其余右键手势选择折叠。 */
export function strokeAction(event: { metaKey: boolean; ctrlKey: boolean }): StrokeAction {
  return event.metaKey || event.ctrlKey ? StrokeAction.Delete : StrokeAction.Fold;
}

/**
 * 普通分支折叠自身，叶子节点折叠直接父节点。
 * 已折叠的分支不继续向上折叠；虚拟森林容器也不是可操作节点。
 */
export function strokeFoldTarget(node: MindNode): MindNode | null {
  const target = node.children.length > 0 ? node : node.parent;
  if (!target || target.virtual || target.folded || target.children.length === 0) {
    return null;
  }
  return target;
}

/**
 * 将线段写为 a + t × (b - a)，其中 t ∈ [0, 1]。
 * 分别求线段在矩形 X、Y 范围内的 t 区间；两者相交就命中。
 * 包含矩形边界与原地采样，因此快速跨过节点、擦边也不会漏判。
 */
export function crossesRect(a: StrokePoint, b: StrokePoint, rect: StrokeTarget): boolean {
  let enter = 0;
  let exit = 1;
  const axes = [
    { start: a.x, delta: b.x - a.x, min: rect.x, max: rect.x + rect.w },
    { start: a.y, delta: b.y - a.y, min: rect.y, max: rect.y + rect.h },
  ];

  for (const { start, delta, min, max } of axes) {
    // 平行于该轴的边界时，坐标始终不变；位于范围外就不可能命中。
    if (delta === 0) {
      if (start < min || start > max) {
        return false;
      }
      continue;
    }

    const first = (min - start) / delta;
    const second = (max - start) / delta;
    // 反向划动时 first、second 的先后会交换，统一成进入和离开区间。
    enter = Math.max(enter, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (enter > exit) {
      return false;
    }
  }
  return true;
}

/** 每次手势建立一次网格；每段轨迹只检查经过区域中的候选矩形。 */
export class StrokeHits {
  /** 已命中的实际操作目标；多个叶子可以共用一个父节点目标。 */
  readonly ids = new Set<string>();
  private cells = new Map<string, StrokeTarget[]>();

  constructor(
    targets: StrokeTarget[],
    private cellSize = 128,
  ) {
    for (const rect of targets) {
      this.visit(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, (key) => {
        const cell = this.cells.get(key) ?? [];
        cell.push(rect);
        this.cells.set(key, cell);
      });
    }
  }

  /** 返回本段新增的操作目标；矩形跨网格或多个叶子命中同一父节点时只触发一次。 */
  add(a: StrokePoint, b: StrokePoint): string[] {
    const added: string[] = [];
    const checked = new Set<string>();
    this.visit(
      Math.min(a.x, b.x),
      Math.min(a.y, b.y),
      Math.max(a.x, b.x),
      Math.max(a.y, b.y),
      (key) => {
        for (const rect of this.cells.get(key) ?? []) {
          const targetId = rect.targetId ?? rect.id;
          if (checked.has(rect.id) || this.ids.has(targetId)) {
            continue;
          }
          checked.add(rect.id);
          if (crossesRect(a, b, rect)) {
            this.ids.add(targetId);
            added.push(targetId);
          }
        }
      },
    );
    return added;
  }

  private visit(x1: number, y1: number, x2: number, y2: number, fn: (key: string) => void): void {
    for (let x = Math.floor(x1 / this.cellSize); x <= Math.floor(x2 / this.cellSize); x++) {
      for (let y = Math.floor(y1 / this.cellSize); y <= Math.floor(y2 / this.cellSize); y++) {
        fn(`${x}:${y}`);
      }
    }
  }
}

/** 光效位于未缩放的覆盖层；轨迹绘制不参与节点测量与布局。 */
export class StrokeTrail {
  private svg: SVGSVGElement;
  private path: SVGPathElement;
  private core: SVGPathElement;
  private tip: SVGCircleElement;
  private points: (StrokePoint & { time: number })[] = [];
  private frame = 0;
  private origin: DOMRect;

  constructor(
    private host: HTMLElement,
    action: StrokeAction,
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
    this.tip = doc.createElementNS(ns, "circle");
    this.tip.setAttribute("r", "3");
    this.svg.append(this.path, this.core, this.tip);
    host.append(this.svg);
  }

  add(point: StrokePoint): void {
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
    // 只保留最近 220ms 的尾迹；停住时保留最后一个点作为鼠标亮点。
    while (this.points.length > 1 && now - this.points[0].time > 220) {
      this.points.shift();
    }
    this.paint();
    if (this.points.length > 1) {
      this.frame = this.host.win.requestAnimationFrame(() => this.tick());
    }
  }

  private paint(): void {
    const d = this.points
      .map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`)
      .join(" ");
    this.path.setAttribute("d", d);
    this.core.setAttribute("d", d);
    const last = this.points.at(-1);
    if (last) {
      this.tip.setAttribute("cx", String(last.x));
      this.tip.setAttribute("cy", String(last.y));
    }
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
