import {
  createNode,
  nodeToCanvas,
  attributesFromCanvas,
  type BranchLayout,
  type Boundary,
  type FloatPos,
  type Relation,
  type Summary,
  type DocStyle,
  type MindNode,
} from "@/src/engine/nodes";
import { parseNodeAttributes } from "./node-attributes";
import { writeNodeAttributes } from "./attributes-write";
export const COLOR_NAMES = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
  "gray",
] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

// 标记里允许单个 %（概要文字里的链接会有 %E4 这种编码），只有 %% 才是注释的结尾
export const MARKER_RE = /[ \t]*%%[ \t]*((?:[^%]|%(?!%))*?)[ \t]*%%[ \t]*$/;
const BLOCK_ID_RE = /[ \t]+\^([A-Za-z0-9-]+)[ \t]*$/;

/** 摘出行尾的 Obsidian 块 id（^abc123） */
export function splitBlockId(text: string): { text: string; blockId?: string } {
  const m = BLOCK_ID_RE.exec(text);
  if (!m) {
    return { text };
  }
  return { text: text.slice(0, m.index).trimEnd(), blockId: m[1] };
}

export function newBlockId(): string {
  return Math.random().toString(36).slice(2, 8);
}
// UI 调色盘可接受名称或 hex；持久格式由 attributes-write 统一写六位色值。
const HEX_RE = /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * 设置里填的节点颜色：逗号或空格隔开，可以是内置的颜色名（跟着主题和暗色模式变），也可以是 #ff8800 这样的色值（固定不变）。
 * 认不出的忽略、重复的去掉；一个都没有时用内置的九种
 */
export function parseNodeColors(input: string): string[] {
  const out: string[] = [];
  for (const raw of input.split(/[,，\s]+/)) {
    const t = raw.trim().toLowerCase();
    const c = (COLOR_NAMES as readonly string[]).includes(t)
      ? t
      : HEX_RE.test(t) && t.startsWith("#")
        ? t
        : null;
    if (c && !out.includes(c)) {
      out.push(c);
    }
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

/** UI projection of the public attributes; never interprets the upstream bare-word protocol. */
export interface Marker {
  annotation?: string;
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
  summaryTopic?: number;
}
export function markerText(text: string): string {
  return text.replace(/[\r\n]+/g, " ").trim();
}
/** callout now uses JSON strings; editing no longer discards quotes or percent signs. */
export function splitMarker(raw: string): { text: string; marker: Marker } {
  const match = MARKER_RE.exec(raw);
  const attrs = parseNodeAttributes(match?.[0] ?? "");
  if (!match || !Object.keys(attrs).length) {
    return { text: raw.trimEnd(), marker: { folded: false } };
  }
  const node = nodeToCanvas({
    data: {
      uid: "marker",
      text: "",
      source: { raw: "", derivedText: "", kind: "list", level: 0, bullet: "" },
      attrs,
    },
    children: [],
  });
  const marker: Marker = { folded: node.folded };
  const mapping = {
    annotation: "annotation",
    color: "color",
    box: "box",
    summary: "summary",
    width: "width",
    side: "side",
    layout: "layout",
    review: "review",
    reviewId: "reviewId",
    float: "float",
    callout: "callout",
    calloutColor: "calloutColor",
    hidden: "hidden",
    table: "table",
    num: "numbered",
    anchor: "anchor",
    rels: "rels",
    summaryTopic: "topicSpan",
  } as const;
  for (const [key, field] of Object.entries(mapping)) {
    const value = node[field as keyof typeof node];
    if (value !== undefined) {
      (marker as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return { text: raw.slice(0, match.index), marker };
}
export function mergeMarker(a: Marker, b: Marker): Marker {
  return { ...a, ...b };
}
/** Clipboard still embeds one comment; document serialization emits independent directive lines. */
export function formatMarker(node: Partial<MindNode>, noTopic = false): string {
  const attrs = attributesFromCanvas({ ...createNode({ parent: null }), ...node });
  if (noTopic) {
    delete attrs.summaryTopic;
  }
  const tail = writeNodeAttributes(attrs);
  return tail
    ? " " +
        tail
          .split("\n")
          .map((line) => line.slice(2, -2))
          .join(",")
          .replace(/^/, "%%") +
        "%%"
    : "";
}
