import type { Position } from "@/src/domain/document";

/** 一段采样线段；坐标系由调用者决定，必须与命中矩形一致。 */
export interface HitSegment {
  from: Position;
  to: Position;
}

/** 调用者提供的矩形快照；矩形与采样点必须使用同一坐标系，索引不读取实时布局。 */
export interface HitTarget {
  /** 矩形身份，用于去重跨网格的候选。 */
  id: string;
  /** 可选的结果身份映射；由调用者决定操作目标，索引只负责映射和去重。 */
  targetId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 将线段写为 a + t × (b - a)，其中 t ∈ [0, 1]。
 * 分别求线段在矩形 X、Y 范围内的 t 区间；两者相交就命中。
 * 包含矩形边界与原地采样，因此快速跨过节点、擦边也不会漏判。
 */
export function crossesRect(a: Position, b: Position, rect: HitTarget): boolean {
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

/** 基于矩形快照建立网格；每段线段只检查经过区域中的候选矩形。 */
export class SegmentHits {
  /** 已命中的结果身份；多个矩形可通过 targetId 合并为一个结果。 */
  readonly ids = new Set<string>();
  private cells = new Map<string, HitTarget[]>();

  constructor(
    targets: HitTarget[],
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

  /** 返回本段新增的目标；跨网格、重复命中或映射至同一身份时只返回一次。 */
  add(a: Position, b: Position): string[] {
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
