import { isBranchLayout, NODE_MAX_WIDTH, NODE_MIN_WIDTH, type BranchLayout, type Boundary, type FloatPos, type HiddenSpan, type Relation, type RelShape, type Summary, type DocStyle, type MindNode } from "@/src/engine/nodes";
export const COLOR_NAMES = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink", "gray"] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

// 标记里允许单个 %（概要文字里的链接会有 %E4 这种编码），只有 %% 才是注释的结尾
export const MARKER_RE = /[ \t]*%%[ \t]*((?:[^%]|%(?!%))*?)[ \t]*%%[ \t]*$/;
const BLOCK_ID_RE = /[ \t]+\^([A-Za-z0-9-]+)[ \t]*$/;

/** 摘出行尾的 Obsidian 块 id（^abc123） */
export function splitBlockId(text: string): { text: string; blockId?: string } {
  const m = BLOCK_ID_RE.exec(text);
  if (!m) return { text };
  return { text: text.slice(0, m.index).trimEnd(), blockId: m[1] };
}

export function newBlockId(): string {
  return Math.random().toString(36).slice(2, 8);
}
// 色值在文件里不带 #：写成 %%#a3e5a2%% 的话，Obsidian 会把 #a3e5a2 当成标签索引进标签面板，
// 即使它在 %% 注释里也一样。读的时候两种都认，写的时候一律去掉 #。
const HEX_RE = /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * 设置里填的节点颜色：逗号或空格隔开，可以是内置的颜色名（跟着主题和暗色模式变），也可以是 #ff8800 这样的色值（固定不变）。
 * 认不出的忽略、重复的去掉；一个都没有时用内置的九种
 */
export function parseNodeColors(input: string): string[] {
  const out: string[] = [];
  for (const raw of input.split(/[,，\s]+/)) {
    const t = raw.trim().toLowerCase();
    const c = (COLOR_NAMES as readonly string[]).includes(t) ? t : HEX_RE.test(t) && t.startsWith("#") ? t : null;
    if (c && !out.includes(c)) out.push(c);
  }
  return out.length ? out : [...COLOR_NAMES];
}

export const DEFAULT_STYLE: DocStyle = {
  indent: "\t",
  bullet: "-",
  blankBeforeList: false,
  blankBeforeHeading: true,
  maxHeadingLevel: 3,
};

interface Marker {
  color?: string;
  folded: boolean;
  box?: Boundary;
  summary?: Summary;
  width?: number;
  side?: "left" | "right";
  layout?: BranchLayout;
  review?: boolean;
  reviewId?: string;
  float?: FloatPos;
  callout?: string;
  calloutColor?: string;
  hidden?: boolean;
  table?: boolean;
  num?: boolean;
  anchor?: string;
  rels?: Relation[];
  /** %%summary-topic=N%%：这一项是前面 N 个兄弟的概要主题 */
  summaryTopic?: number;
}

/** 关联线两头的标识：字母、数字、- 和 _ */
const REL_ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

/**
 * 标记里的一项：box、box=3、summary=2、callout 可带一个 "文字"（文字里不能有 " 和 %%）；
 * rel=r1 也可以带 "文字"；其余按空白切
 */
const MARKER_TOKEN_RE = /(box|summary|callout)(?:=(\d+))?(?:[ \t]*"((?:[^"%]|%(?!%))*)")?(?=\s|$)|rel=([A-Za-z0-9_-]{1,32})(?:[ \t]*"((?:[^"%]|%(?!%))*)")?(?=\s|$)|\S+/g;

/** 写进标记的文字：去掉会截断标记的 " 和 %%（单个 % 留着） */
export function markerText(s: string): string {
  return s.replace(/"/g, "").replace(/%{2,}/g, "%").replace(/[\r\n]+/g, " ").trim();
}

/** 从标签末尾摘出我们认识的 %% 标记；不认识的注释原样留在文本里 */
/**
 * 标注文字 → 标记里的样子：换行写成 <br>；英文双引号会截断标记，换成中文引号（左右交替），%% 换成 %
 */
export function calloutToMarker(s: string): string {
  let open = false;
  return s
    // 文字颜色 <span style="…">、荧光笔 <mark style="…">：属性改用单引号，不然双引号会截断标记（标注也能上颜色，群里反馈）
    .replace(/<(span|mark) style="([^"<>]*)">/g, "<$1 style='$2'>")
    .replace(/"/g, () => {
      open = !open;
      return open ? "\u201c" : "\u201d";
    })
    .replace(/%{2,}/g, "%")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .join("<br>")
    .replace(/^(<br>)+|(<br>)+$/g, "")
    .trim();
}

/** 标记里的标注文字 → 内存里的（<br> 还原成换行） */
export function calloutFromMarker(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<(span|mark) style='([^'<>]*)'>/g, '<$1 style="$2">')
    .trim();
}

export function splitMarker(text: string): { text: string; marker: Marker } {
  const m = MARKER_RE.exec(text);
  const marker: Marker = { folded: false };
  if (!m) return { text: text.trimEnd(), marker };
  const tokens = [...m[1].matchAll(MARKER_TOKEN_RE)];
  if (tokens.length === 0) return { text: text.trimEnd(), marker };
  let sw: number | undefined;
  let isFloat = false;
  let fx: number | undefined;
  let fy: number | undefined;
  for (const tok of tokens) {
    const t = tok[0];
    const lower = t.toLowerCase();
    if (tok[4] !== undefined) {
      (marker.rels ??= []).push({ to: tok[4], label: tok[5]?.trim() ?? "" });
    } else if (/^c[12]?=-?\d{1,6},-?\d{1,6}$/.test(lower) && marker.rels?.length) {
      // 弯曲跟着前面最近的那条 rel：c= 旧的一个控制点；c1= c2= 两个控制点（#28）
      const eq = lower.indexOf("=");
      const [x, y] = lower.slice(eq + 1).split(",").map(Number);
      const rel = marker.rels[marker.rels.length - 1];
      const which = lower.slice(0, eq) as "c" | "c1" | "c2";
      rel[which] = { x, y };
    } else if (/^line=(curve|straight|elbow)$/.test(lower) && marker.rels?.length) {
      // 线形跟着前面最近的那条 rel（#53）
      marker.rels[marker.rels.length - 1].shape = lower.slice(5) as RelShape;
    } else if (/^id=/.test(lower) && REL_ID_RE.test(t.slice(3))) {
      marker.anchor = t.slice(3);
    } else if (tok[1] === "box") {
      marker.box = { span: Math.max(1, Number(tok[2] ?? 1)), title: tok[3]?.trim() ?? "" };
    } else if (tok[1] === "summary") {
      marker.summary = { span: Math.max(1, Number(tok[2] ?? 1)), text: tok[3]?.trim() ?? "" };
    } else if (tok[1] === "callout") {
      // 带数字的 callout=2 不是我们写的，整段当普通文字
      if (tok[2] !== undefined) return { text: text.trimEnd(), marker: { folded: false } };
      const c = calloutFromMarker(tok[3] ?? "");
      if (c) marker.callout = c;
    } else if (/^cc=/.test(lower) && ((COLOR_NAMES as readonly string[]).includes(lower.slice(3)) || HEX_RE.test(lower.slice(3)))) {
      const c = lower.slice(3);
      marker.calloutColor = c.startsWith("#") || (COLOR_NAMES as readonly string[]).includes(c) ? c : `#${c}`;
    } else if (/^summary-topic=\d{1,3}$/.test(lower)) {
      marker.summaryTopic = Math.max(1, Number(lower.slice(14)));
    } else if (/^sw=\d{1,6}$/.test(lower)) {
      sw = Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, Number(lower.slice(3))));
    } else if (/^w=\d{1,6}$/.test(lower)) {
      marker.width = Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, Number(lower.slice(2))));
    } else if (lower === "left" || lower === "right") {
      marker.side = lower;
    } else if (/^layout=/.test(lower)) {
      const v = lower.slice(7);
      // 不认识的结构名：整段当普通文字（和别的标记一样，不是我们写的就不碰）
      if (!isBranchLayout(v)) return { text: text.trimEnd(), marker: { folded: false } };
      marker.layout = v;
    } else if (lower === "review") {
      marker.review = true;
    } else if (/^rv=[a-z0-9]{4,16}$/.test(lower)) {
      marker.reviewId = lower.slice(3);
    } else if (lower === "float") {
      isFloat = true;
    } else if (/^[xy]=-?\d{1,6}$/.test(lower)) {
      if (lower[0] === "x") fx = Number(lower.slice(2));
      else fy = Number(lower.slice(2));
    } else if (lower === "fold") marker.folded = true;
    else if (lower === "hide") marker.hidden = true;
    else if (lower === "table") marker.table = true;
    else if (lower === "num") marker.num = true;
    else if ((COLOR_NAMES as readonly string[]).includes(lower)) marker.color = lower;
    // 内存里保留 # 前缀，直接当 CSS 颜色用
    else if (HEX_RE.test(t)) marker.color = lower.startsWith("#") ? lower : `#${lower}`;
    else return { text: text.trimEnd(), marker: { folded: false } };
  }
  if (sw && marker.summary) marker.summary.width = sw;
  // cc= 只跟着 callout 出现才算数
  if (!marker.callout) delete marker.calloutColor;
  // x= / y= 只跟着 float 出现；单独出现说明不是我们的标记，整段当普通文字
  if (!isFloat && (fx !== undefined || fy !== undefined)) return { text: text.trimEnd(), marker: { folded: false } };
  if (isFloat) marker.float = { x: fx ?? 0, y: fy ?? 0 };
  return { text: text.slice(0, m.index).trimEnd(), marker };
}

/** 两处标记合在一起：b 里写了的以 b 为准，折叠任一处有就算 */
export function mergeMarker(a: Marker, b: Marker): Marker {
  const out: Marker = { ...a };
  for (const [k, v] of Object.entries(b) as [keyof Marker, Marker[keyof Marker]][]) if (v !== undefined && k !== "folded") (out as unknown as Record<string, unknown>)[k] = v;
  out.folded = a.folded || b.folded;
  return out;
}

/** 外框 / 概要写回的跨度：范围里夹着隐藏的兄弟、在脑图里又没改过时，照文件原来写的 */
const spanOf = (g: { span: number; raw?: HiddenSpan }) => (g.raw && g.raw.visible === g.span ? g.raw.span : g.span);

/** noTopic：概要主题单独复制出去时不带 summary-topic（粘到别处就是普通节点） */
export function formatMarker(
  node: Pick<MindNode, "color" | "folded" | "box" | "summary" | "width" | "side" | "layout" | "review" | "reviewId" | "float" | "callout" | "calloutColor" | "hidden" | "table" | "numbered" | "anchor" | "rels" | "topicOf" | "topicSpan"> & { children?: MindNode[] },
  noTopic = false,
): string {
  const parts: string[] = [];
  if (node.color) parts.push(node.color.startsWith("#") ? node.color.slice(1) : node.color);
  if (node.folded) parts.push("fold");
  if (node.hidden) parts.push("hide");
  if (node.table) parts.push("table");
  // 子节点编号：全是列表子节点时靠有序列表表示，不用写；有标题子节点（或没有列表子节点）才记在标记里
  const kids = node.children ?? [];
  if (node.numbered && (!kids.length || kids.some((c) => c.kind === "heading"))) parts.push("num");
  if (node.width) parts.push(`w=${Math.round(node.width)}`);
  if (node.side) parts.push(node.side);
  if (node.layout) parts.push(`layout=${node.layout}`);
  if (node.review) parts.push("review");
  if (node.reviewId) parts.push(`rv=${node.reviewId}`);
  if (node.box) {
    const title = node.box.title.replace(/["%]/g, "").trim();
    const span = spanOf(node.box);
    parts.push(`box${span > 1 ? `=${span}` : ""}${title ? ` "${title}"` : ""}`);
  }
  // 概要主题的起始节点上不写 summary：概要写在概要主题那一项上
  const topicSpan = noTopic ? undefined : node.topicOf?.summary?.topic === node ? spanOf(node.topicOf.summary) : node.topicSpan;
  if (topicSpan !== undefined) parts.push(`summary-topic=${topicSpan}`);
  if (node.summary && !node.summary.topic) {
    const text = markerText(node.summary.text);
    const span = spanOf(node.summary);
    parts.push(`summary${span > 1 ? `=${span}` : ""}${text ? ` "${text}"` : ""}`);
    if (node.summary.width) parts.push(`sw=${Math.round(node.summary.width)}`);
  }
  if (node.float) parts.push(`float x=${Math.round(node.float.x)} y=${Math.round(node.float.y)}`);
  const callout = node.callout ? calloutToMarker(node.callout) : "";
  if (callout) parts.push(`callout "${callout}"`);
  if (callout && node.calloutColor) parts.push(`cc=${node.calloutColor.startsWith("#") ? node.calloutColor.slice(1) : node.calloutColor}`);
  if (node.anchor) parts.push(`id=${node.anchor}`);
  for (const r of node.rels ?? []) {
    const label = markerText(r.label);
    parts.push(`rel=${r.to}${label ? ` "${label}"` : ""}`);
    if (r.c1 && r.c2) parts.push(`c1=${Math.round(r.c1.x)},${Math.round(r.c1.y)}`, `c2=${Math.round(r.c2.x)},${Math.round(r.c2.y)}`);
    else if (r.c) parts.push(`c=${Math.round(r.c.x)},${Math.round(r.c.y)}`);
    if (r.shape) parts.push(`line=${r.shape}`);
  }
  return parts.length ? ` %%${parts.join(" ")}%%` : "";
}

