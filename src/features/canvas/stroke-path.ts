/** 屏幕坐标中的采样点；命中检测和刀光几何共用同一坐标系。 */
export interface StrokePoint {
  x: number;
  y: number;
}

/** 将带状刀刃的两侧用二次曲线连接，避免低采样率下出现折线棱角。 */
function smoothEdge(points: readonly StrokePoint[]): string {
  let path = "";
  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i];
    const next = points[i + 1];
    path += ` Q${point.x},${point.y} ${(point.x + next.x) / 2},${(point.y + next.y) / 2}`;
  }
  const last = points[points.length - 1];
  return path + ` L${last.x},${last.y}`;
}

/**
 * 近期轨迹投影成闭合刀刃：两端收尖，中段较宽；宽度使用屏幕像素，不随导图缩放。
 * 补入段中点，使仅有两个采样点的快速划动也能形成刀光；重复点不产生非法法线。
 * 几何只处理最多 64 个近期样本，与导图节点数量无关。
 */
export function bladePath(samples: readonly StrokePoint[], halfWidth: number): string {
  const points: StrokePoint[] = [];
  for (const point of samples.slice(-64)) {
    const previous = points[points.length - 1];
    if (previous?.x === point.x && previous.y === point.y) {
      continue;
    }
    if (previous) {
      points.push({ x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 });
    }
    points.push(point);
  }
  if (points.length < 3 || halfWidth <= 0) {
    return "";
  }
  const left: StrokePoint[] = [];
  const right: StrokePoint[] = [];
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const previous = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next.x - previous.x;
    let dy = next.y - previous.y;
    // 急转回原路时两侧采样可能重合，改用刚经过的方向定义刀刃法线。
    if (dx === 0 && dy === 0) {
      dx = point.x - previous.x;
      dy = point.y - previous.y;
    }
    const length = Math.hypot(dx, dy) || 1;
    const width = halfWidth * Math.sin((Math.PI * i) / (points.length - 1));
    const nx = (-dy / length) * width;
    const ny = (dx / length) * width;
    left.push({ x: point.x + nx, y: point.y + ny });
    right.push({ x: point.x - nx, y: point.y - ny });
  }
  const first = left[0];
  return `M${first.x},${first.y}` + smoothEdge(left) + smoothEdge(right.reverse()) + " Z";
}
