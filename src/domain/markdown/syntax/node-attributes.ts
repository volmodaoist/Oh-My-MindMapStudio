import { FolderEntryKind } from "@/src/domain/folders";
import { BranchSide } from "@/src/domain/document";
import { decodeText, pipeParts } from "./scalars";
/** 行尾 %%key:value;key:value%% 指令；分号分隔属性，逗号属于坐标值。 */
import type {
  AnchorSide,
  NodeAttributes,
  Position,
  RelationGeometry,
  RelationRef,
  SummaryEntry,
} from "@/src/domain/document";

export interface DirectiveSegment {
  key: string;
  value: string;
  raw: string;
}
export const ATTRIBUTE_KEYS = [
  "path",
  "entryKind",
  "shortcutId",
  "note",
  "id",
  "side",
  "fold",
  "color",
  "rel",
  "sum",
  "pos",
  "layout",
  "width",
  "box",
  "callout",
  "calloutColor",
  "hidden",
  "numbered",
  "table",
  "review",
  "reviewId",
  "summaryTopic",
] as const;
export type AttributeKey = (typeof ATTRIBUTE_KEYS)[number];

/** 只读取一个单行注释；分隔符在引号外且后面有字段名时才生效。 */
export function directiveSegments(raw: string): DirectiveSegment[] {
  const match = /^[ \t]*%%([^\r\n]*)%%[ \t]*$/.exec(raw);
  if (!match) {
    return [];
  }
  const body = match[1];
  const result: DirectiveSegment[] = [];
  const keys: { index: number; token: string; key: string }[] = [];
  let quoted = false;
  let escaped = false;
  for (let at = 0; at < body.length; at++) {
    const char = body[at];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\" && quoted) {
      escaped = true;
      continue;
    }
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (quoted || (at !== 0 && char !== ";")) {
      continue;
    }
    const key = /^(?:;)?\s*([A-Za-z][\w-]*)\s*:/.exec(body.slice(at));
    if (key) {
      keys.push({ index: at, token: key[0], key: key[1] });
      at += key[0].length - 1;
    }
  }
  if (!keys.length) {
    return [{ key: "", value: body, raw }];
  }
  if (keys[0].index > 0) {
    const value = body.slice(0, keys[0].index);
    result.push({ key: "", value, raw: `%%${value}%%` });
  }
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const end = keys[i + 1]?.index ?? body.length;
    const value = body.slice(key.index + key.token.length, end).trim();
    const start = key.index + (body[key.index] === ";" ? 1 : 0);
    result.push({
      key: key.key,
      value,
      raw: keys.length === 1 ? raw : `%%${body.slice(start, end)}%%`,
    });
  }
  return result;
}
export function normalizeColor(value: string): string | undefined {
  return /^(?:#[\da-f]{6}|none)$/i.test(value.trim()) ? value.trim().toLowerCase() : undefined;
}
const number = (value: string): number | undefined =>
  value.trim() && Number.isFinite(Number(value)) ? Number(value) : undefined;
const identifier = (value: string): string | undefined =>
  /^[A-Za-z\d_-]{1,64}$/.test(value) ? value : undefined;
const bool = (value: string): boolean | undefined =>
  value === "1" ? true : value === "0" ? false : undefined;
export function parsePosition(value: string): Position | undefined {
  const pieces = value.split(",");
  if (pieces.length !== 2) {
    return undefined;
  }
  const x = number(pieces[0]);
  const y = number(pieces[1]);
  return x !== undefined && y !== undefined ? { x, y } : undefined;
}
export function parseGeometry(value: string): RelationGeometry | undefined {
  const p = value.split(",").map((piece) => piece.trim());
  const sides = ["left", "right", "top", "bottom", "auto"];
  if (p.length !== 8 || !sides.includes(p[0]) || !sides.includes(p[2])) {
    return undefined;
  }
  const values = [p[1], p[3], ...p.slice(4)].map(number);
  if (values.some((v) => v === undefined)) {
    return undefined;
  }
  return {
    fromDir: p[0] as AnchorSide,
    fromRange: values[0]!,
    toDir: p[2] as AnchorSide,
    toRange: values[1]!,
    ctl1: { x: values[2]!, y: values[3]! },
    ctl2: { x: values[4]!, y: values[5]! },
  };
}
function relation(value: string): RelationRef | undefined {
  const parts = pipeParts(value);
  const target = identifier(parts.shift() ?? "");
  if (!target) {
    return undefined;
  }
  const ref: RelationRef = { target, label: "" };
  const labels: string[] = [];
  for (const part of parts) {
    if (part.startsWith("geo=")) {
      ref.geo = parseGeometry(part.slice(4));
    } else if (part.startsWith("bend=")) {
      ref.bend = parsePosition(part.slice(5));
    } else if (part.startsWith("color=")) {
      const color = normalizeColor(part.slice(6));
      if (color !== "none") {
        ref.color = color;
      }
    } else if (/^line=(curve|straight|elbow)$/.test(part)) {
      ref.line = part.slice(5) as RelationRef["line"];
    } else {
      const text = decodeText(part);
      if (text === undefined) {
        return undefined;
      }
      labels.push(text);
    }
  }
  ref.label = labels.join(" | ");
  return ref;
}
function summary(value: string): SummaryEntry | undefined {
  const parts = pipeParts(value);
  const count = number(parts.shift() ?? "");
  if (count === undefined || count < 1 || !Number.isInteger(count) || count > 999) {
    return undefined;
  }
  const widthPart = parts.find((p) => /^width=/.test(p));
  const width = widthPart ? number(widthPart.slice(6)) : undefined;
  return {
    count,
    text: parts
      .filter((p) => p !== widthPart)
      .map((p) => decodeText(p) ?? p)
      .join(" | "),
    ...(width && width > 0 ? { width } : {}),
  };
}
export function parseNodeAttributes(raw: string): NodeAttributes {
  const attrs: NodeAttributes = {};
  for (const { key, value } of directiveSegments(raw)) {
    switch (key) {
      case "path":
      case "shortcutId": {
        const text = decodeText(value);
        if (text !== undefined && !/[\r\n\0]/.test(text)) {
          attrs[key] = text;
        }
        break;
      }
      case "entryKind":
        if (Object.values(FolderEntryKind).includes(value as FolderEntryKind)) {
          attrs.entryKind = value as FolderEntryKind;
        }
        break;
      case "id": {
        const v = identifier(value);
        if (v) {
          attrs.id = v;
        }
        break;
      }
      case "side":
        if ((Object.values(BranchSide) as readonly string[]).includes(value)) {
          attrs.side = value as BranchSide;
        }
        break;
      case "fold": {
        const v = bool(value);
        if (v !== undefined) {
          attrs.fold = v;
        }
        break;
      }
      case "color": {
        const v = normalizeColor(value);
        if (v) {
          attrs.color = v;
        }
        break;
      }
      case "rel": {
        const v = relation(value);
        if (v) {
          (attrs.rel ??= []).push(v);
        }
        break;
      }
      case "sum": {
        const v = summary(value);
        if (v) {
          (attrs.sum ??= []).push(v);
        }
        break;
      }
      case "pos": {
        const v = parsePosition(value);
        if (v) {
          attrs.pos = v;
        }
        break;
      }
      case "layout":
        if (value) {
          attrs.layout = value;
        }
        break;
      case "width":
      case "summaryTopic": {
        const v = number(value);
        if (v && v > 0) {
          attrs[key] = v;
        }
        break;
      }
      case "box": {
        const v = summary(value);
        if (v) {
          attrs.box = { count: v.count, title: v.text };
        }
        break;
      }
      case "note":
      case "callout": {
        const v = decodeText(value);
        if (v !== undefined) {
          attrs[key] = v;
        }
        break;
      }
      case "calloutColor": {
        const v = normalizeColor(value);
        if (v) {
          attrs.calloutColor = v;
        }
        break;
      }
      case "reviewId": {
        const v = identifier(value);
        if (v) {
          attrs.reviewId = v;
        }
        break;
      }
      case "hidden":
      case "numbered":
      case "table":
      case "review": {
        const v = bool(value);
        if (v !== undefined) {
          attrs[key] = v;
        }
        break;
      }
    }
  }
  return attrs;
}
