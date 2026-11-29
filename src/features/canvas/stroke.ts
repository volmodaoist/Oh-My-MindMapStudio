import { allChildren, topicsOf, type MindNode } from "@/src/engine/nodes";

import { bladePath, type StrokePoint } from "./stroke-path";
export type { StrokePoint } from "./stroke-path";

/** 手势开始时记录的可操作节点矩形，不随轨迹预览修改布局。 */
export interface StrokeTarget {
  /** 被轨迹划过的矩形身份，用于去重跨网格的候选。 */
  id: string;
  /** 叶子折叠时对应父节点；删除时省略，仍操作命中的节点自身。 */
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

/** 叶子以直接父节点为折叠目标；真实分支即使已折叠仍以自身为目标。 */
export function strokeFoldTarget(node: MindNode): MindNode | null {
  if (node.virtual) {
    return null;
  }
  const branch = allChildren(node).length > 0 || topicsOf(node).length > 0;
  const target = branch ? node : node.parent;
  return target && !target.virtual ? target : null;
}

/**
 * 命中展开节点时折叠整棵子树；命中折叠节点时只展开它自身。
 * 先快照命中状态，再合并需要折叠的子树，避免父子同时命中时取反两次。
 * 每个后代至多访问一次，成本取决于命中数量与实际折叠的节点数量。
 */
export function toggleStrokeFolds(nodes: readonly MindNode[]): void {
  const hits = new Map(nodes.filter((node) => !node.virtual).map((node) => [node, node.folded]));
  const covered = new Set<MindNode>();
  for (const [node, folded] of hits) {
    if (folded) {
      continue;
    }
    const pending = [node];
    while (pending.length) {
      const current = pending.pop()!;
      if (covered.has(current)) {
        continue;
      }
      covered.add(current);
      current.folded = true;
      pending.push(...allChildren(current), ...topicsOf(current));
    }
  }
  for (const [node, folded] of hits) {
    // 已被命中祖先折叠的后代保持收起；其它折叠节点只打开自身。
    if (folded && !covered.has(node)) {
      node.folded = false;
    }
  }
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
  /** 已命中的操作目标；兄弟叶子与父节点的矩形共用一次折叠操作。 */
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

  /** 返回本段新增的目标；跨网格、重复命中或多个兄弟叶子只触发一次。 */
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
    // 填充刀刃配柔和外晕，不叠加亮球；尾迹几何与节点布局无关。
    this.svg.append(this.path, this.core);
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
    const last = this.points.at(-1);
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
