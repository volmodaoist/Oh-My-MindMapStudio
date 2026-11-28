export interface MapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface MapTransform {
  scale: number;
  x: number;
  y: number;
}

/** One uniform scale fits the whole forest, including negative world coordinates. */
export function fitMiniMap(
  bounds: MapRect,
  width: number,
  height: number,
  padding = 10,
): MapTransform {
  const scale = Math.min(
    Math.max(1, width - padding * 2) / Math.max(1, bounds.w),
    Math.max(1, height - padding * 2) / Math.max(1, bounds.h),
  );
  return {
    scale,
    x: (width - bounds.w * scale) / 2 - bounds.x * scale,
    y: (height - bounds.h * scale) / 2 - bounds.y * scale,
  };
}

export function worldFromMiniMap(
  x: number,
  y: number,
  transform: MapTransform,
): { x: number; y: number } {
  return { x: (x - transform.x) / transform.scale, y: (y - transform.y) / transform.scale };
}

/** Clip the viewport indicator to the panel; the full scene never stretches to match viewport aspect ratio. */
export function miniMapViewport(
  view: { tx: number; ty: number; k: number; cw?: number; ch?: number },
  transform: MapTransform,
  width: number,
  height: number,
): MapRect {
  const x = (-view.tx / view.k) * transform.scale + transform.x;
  const y = (-view.ty / view.k) * transform.scale + transform.y;
  const right = Math.min(width, x + ((view.cw ?? 0) / view.k) * transform.scale);
  const bottom = Math.min(height, y + ((view.ch ?? 0) / view.k) * transform.scale);
  const left = Math.max(0, x);
  const top = Math.max(0, y);
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}
