/** Screen-space stroke hit testing; a fast segment must hit nodes between pointer samples. */
export interface StrokePoint { x: number; y: number }
export interface StrokeTarget { id: string; x: number; y: number; w: number; h: number }
export type StrokeAction = "fold" | "delete";
export function strokeAction(event: { metaKey: boolean; ctrlKey: boolean }): StrokeAction {
  return event.metaKey || event.ctrlKey ? "delete" : "fold";
}
export function crossesRect(a: StrokePoint, b: StrokePoint, rect: StrokeTarget): boolean {
  let lo = 0, hi = 1;
  for (const [start, delta, min, max] of [[a.x, b.x - a.x, rect.x, rect.x + rect.w], [a.y, b.y - a.y, rect.y, rect.y + rect.h]]) {
    if (!delta) { if (start < min || start > max) return false; continue; }
    const t1 = (min - start) / delta, t2 = (max - start) / delta;
    lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    if (lo > hi) return false;
  }
  return true;
}
/** Index once per gesture; inspect only nearby grid cells per sample, deduplicate repeated hits. */
export class StrokeHits {
  readonly ids = new Set<string>();
  private cells = new Map<string, StrokeTarget[]>();
  constructor(targets: StrokeTarget[], private cellSize = 128) {
    for (const rect of targets) this.visit(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, key => {
      const cell = this.cells.get(key) ?? []; cell.push(rect); this.cells.set(key, cell);
    });
  }
  add(a: StrokePoint, b: StrokePoint): string[] {
    const added: string[] = [], checked = new Set<string>();
    this.visit(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), key => {
      for (const rect of this.cells.get(key) ?? []) {
        if (checked.has(rect.id) || this.ids.has(rect.id)) continue;
        checked.add(rect.id);
        if (crossesRect(a, b, rect)) { this.ids.add(rect.id); added.push(rect.id); }
      }
    });
    return added;
  }
  private visit(x1: number, y1: number, x2: number, y2: number, fn: (key: string) => void): void {
    for (let x = Math.floor(x1 / this.cellSize); x <= Math.floor(x2 / this.cellSize); x++) {
      for (let y = Math.floor(y1 / this.cellSize); y <= Math.floor(y2 / this.cellSize); y++) fn(`${x}:${y}`);
    }
  }
}

/** A short luminous trail in an untransformed overlay; rendering never changes node layout. */
export class StrokeTrail {
  private svg: SVGSVGElement;
  private path: SVGPathElement;
  private core: SVGPathElement;
  private tip: SVGCircleElement;
  private points: (StrokePoint & { time: number })[] = [];
  private frame = 0;
  private origin: DOMRect;
  constructor(private host: HTMLElement, action: StrokeAction) {
    const ns = "http://www.w3.org/2000/svg", doc = host.ownerDocument;
    this.origin = host.getBoundingClientRect();
    this.svg = doc.createElementNS(ns, "svg"); this.svg.classList.add("mm-stroke-trail", `is-${action}`);
    this.path = doc.createElementNS(ns, "path"); this.core = doc.createElementNS(ns, "path");
    this.path.classList.add("mm-stroke-glow"); this.core.classList.add("mm-stroke-core");
    this.tip = doc.createElementNS(ns, "circle"); this.tip.setAttribute("r", "3");
    this.svg.append(this.path, this.core, this.tip); host.append(this.svg);
  }
  add(point: StrokePoint): void {
    this.points.push({ x: point.x - this.origin.left, y: point.y - this.origin.top, time: performance.now() });
    this.paint();
    if (!this.frame) this.frame = this.host.win.requestAnimationFrame(() => this.tick());
  }
  private tick(): void {
    this.frame = 0;
    const now = performance.now();
    while (this.points.length > 1 && now - this.points[0].time > 220) this.points.shift();
    this.paint();
    if (this.points.length > 1) this.frame = this.host.win.requestAnimationFrame(() => this.tick());
  }
  private paint(): void {
    const d = this.points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
    this.path.setAttribute("d", d); this.core.setAttribute("d", d);
    const last = this.points.at(-1);
    if (last) { this.tip.setAttribute("cx", String(last.x)); this.tip.setAttribute("cy", String(last.y)); }
  }
  destroy(fade = false): void {
    if (this.frame) this.host.win.cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (fade) { this.svg.classList.add("is-finished"); this.host.win.setTimeout(() => this.svg.remove(), 180); }
    else this.svg.remove();
  }
}
