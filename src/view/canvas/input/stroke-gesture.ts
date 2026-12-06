import { StrokeAction } from "./stroke";
import { SegmentHits, type HitTarget, type HitSegment } from "@/src/domain/mindmap/geometry";
import type { Position } from "@/src/domain/document";

/** 可替换的视觉端口；命中与取消逻辑不依赖 DOM，也不写文档。 */
export interface StrokeFeedback {
  createTrail(action: StrokeAction): {
    add(point: Position): void;
    destroy(fade: boolean): void;
  };
  preview(id: string, action: StrokeAction, active: boolean): void;
}

/** 松手时交回画布协调层，由它提交一批折叠或删除。 */
export interface StrokeResult {
  action: StrokeAction;
  ids: ReadonlySet<string>;
  /** 每个目标第一次命中的线段；重复划过不会改变已确定的切开方向。 */
  cuts: ReadonlyMap<string, HitSegment>;
}

/** 一次右键轨迹拥有固定操作、命中索引和视觉反馈；结束后释放所有预览。 */
export class StrokeGesture {
  private state: {
    action: StrokeAction;
    hits: SegmentHits;
    trail: ReturnType<StrokeFeedback["createTrail"]>;
    last: Position;
    cuts: Map<string, HitSegment>;
  } | null = null;

  constructor(private feedback: StrokeFeedback) {}

  get active(): boolean {
    return this.state !== null;
  }

  /** 按下时快照屏幕坐标矩形；更换手势会取消上一条，避免预览遗留。 */
  begin(action: StrokeAction, targets: HitTarget[], point: Position): void {
    this.end(false);
    const trail = this.feedback.createTrail(action);
    trail.add(point);
    this.state = { action, hits: new SegmentHits(targets), trail, last: point, cuts: new Map() };
  }

  /** 用连续采样之间的线段命中，快速划过也能检测；重复命中不重复反馈。 */
  update(point: Position): void {
    const state = this.state;
    if (!state) {
      return;
    }
    for (const id of state.hits.add(state.last, point)) {
      state.cuts.set(id, { from: { ...state.last }, to: { ...point } });
      this.feedback.preview(id, state.action, true);
    }
    state.trail.add(point);
    state.last = point;
  }

  /** 提交与取消都清理视觉资源；是否修改文档由调用方根据 apply 决定。 */
  end(apply: boolean): StrokeResult | null {
    const state = this.state;
    if (!state) {
      return null;
    }
    this.state = null;
    state.trail.destroy(apply);
    for (const id of state.hits.ids) {
      this.feedback.preview(id, state.action, false);
    }
    return { action: state.action, ids: state.hits.ids, cuts: state.cuts };
  }
}
