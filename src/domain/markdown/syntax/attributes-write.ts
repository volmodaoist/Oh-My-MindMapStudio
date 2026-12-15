import { encodeText } from "./scalars";
import type { NodeAttributes, RelationGeometry } from "@/src/domain/document";
import {
  ATTRIBUTE_KEYS,
  directiveSegments,
  parseNodeAttributes,
  type AttributeKey,
} from "./node-attributes";

const position = (p: { x: number; y: number }) => `${p.x},${p.y}`;
function geometry(g: RelationGeometry): string {
  return `${g.fromDir},${g.fromRange},${g.toDir},${g.toRange},${position(g.ctl1)},${position(g.ctl2)}`;
}
function valueOf(attrs: NodeAttributes, key: AttributeKey): unknown {
  const value = attrs[key];
  if (
    (key === "side" && value === "auto") ||
    value === false ||
    (Array.isArray(value) && !value.length)
  ) {
    return undefined;
  }
  return value;
}
function field(attrs: NodeAttributes, key: AttributeKey): string[] {
  const value = valueOf(attrs, key);
  if (value === undefined) {
    return [];
  }
  const line = (v: string) => `%%${key}:${v}%%`;
  if (key === "rel") {
    return (attrs.rel ?? []).map((ref) =>
      line(
        ref.target +
          (ref.label ? ` | ${encodeText(ref.label)}` : "") +
          (ref.geo
            ? ` | geo=${geometry(ref.geo)}`
            : ref.bend
              ? ` | bend=${position(ref.bend)}`
              : "") +
          (ref.color ? ` | color=${ref.color}` : "") +
          (ref.line ? ` | line=${ref.line}` : ""),
      ),
    );
  }
  if (key === "sum") {
    return (attrs.sum ?? [])
      .filter((s) => !s.topic)
      .map((s) =>
        line(
          `${s.count}${s.text ? ` | ${encodeText(s.text)}` : ""}${s.width ? ` | width=${s.width}` : ""}`,
        ),
      );
  }
  if (key === "pos") {
    return [line(position(attrs.pos!))];
  }
  if (key === "box") {
    return [
      line(`${attrs.box!.count}${attrs.box!.title ? ` | ${encodeText(attrs.box!.title)}` : ""}`),
    ];
  }
  if (key === "note" || key === "callout" || key === "path" || key === "shortcutId") {
    return [line(encodeText(attrs[key]!))];
  }
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? [line(value === true ? "1" : String(value))]
    : [];
}
/** 只改实际变化的属性；未知/非法段和未改属性继续保留，不做加载迁移。 */
export function writeNodeAttributes(attrs: NodeAttributes, previousTail = ""): string {
  const previous = parseNodeAttributes(previousTail);
  const changed = new Set(
    ATTRIBUTE_KEYS.filter(
      (key) => JSON.stringify(valueOf(attrs, key)) !== JSON.stringify(valueOf(previous, key)),
    ),
  );
  if (!changed.size) {
    return previousTail;
  }
  const kept = directiveSegments(previousTail)
    .filter((segment) => !changed.has(segment.key as AttributeKey))
    .map((segment) => segment.raw);
  for (const key of changed) {
    kept.push(...field(attrs, key));
  }
  return kept.length ? `%%${kept.map((segment) => segment.trim().slice(2, -2)).join(";")}%%` : "";
}
