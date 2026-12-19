/** 工具栏的停靠边，画布和设置共用。 */
export enum ToolbarPosition {
  Bottom = "bottom",
  Top = "top",
  Left = "left",
  Right = "right",
}

export interface ToolbarBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * 拖动结束后按工具栏到画布四边的最近距离选择停靠边。
 * 距离用矩形边缘而不是中心，宽工具栏拖到角落时也按实际靠近的那一边吸附。
 */
export function snapToolbarPosition(bar: ToolbarBounds, bounds: ToolbarBounds): ToolbarPosition {
  const candidates: { position: ToolbarPosition; distance: number }[] = [
    { position: ToolbarPosition.Top, distance: bar.top - bounds.top },
    { position: ToolbarPosition.Bottom, distance: bounds.bottom - bar.bottom },
    { position: ToolbarPosition.Left, distance: bar.left - bounds.left },
    { position: ToolbarPosition.Right, distance: bounds.right - bar.right },
  ];
  let best = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (candidate.distance < best.distance) {
      best = candidate;
    }
  }
  return best.position;
}
