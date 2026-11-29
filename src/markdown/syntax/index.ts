/** syntax 能力的具名入口。 */
export { writeNodeAttributes } from "./attributes-write";
export { fencedLines, openCodeFence, closesCodeFence } from "./fence";
export type { CodeFence } from "./fence";
export { footnoteDefinitions, footnoteReferences, splitTrailingFootnotes } from "./footnotes";
export type { FootnoteDefinition } from "./footnotes";
export {
  frontmatterValue,
  setFrontmatterValue,
  fillTemplate,
  withFrontmatter,
} from "./frontmatter";
export {
  COLOR_NAMES,
  MARKER_RE,
  splitBlockId,
  newBlockId,
  parseNodeColors,
  DEFAULT_STYLE,
  markerText,
  splitMarker,
  mergeMarker,
  formatMarker,
} from "./markers";
export type { ColorName, Marker } from "./markers";
export {
  ATTRIBUTE_KEYS,
  directiveSegments,
  normalizeColor,
  parsePosition,
  parseGeometry,
  parseNodeAttributes,
} from "./node-attributes";
export type { DirectiveSegment, AttributeKey } from "./node-attributes";
export { parseNodeSource } from "./node-source";
export {
  noteNeedsEscape,
  quoteListNote,
  unquoteListNote,
  blankAfterQuotedNotes,
  isEscapedNote,
  escapeNote,
  unescapeNote,
  normalizeNote,
} from "./notes";
export { encodeText, decodeText, pipeParts } from "./scalars";
export {
  HEADING_RE,
  LIST_RE,
  FENCE_RE,
  tokenize,
  interruptsParagraph,
  cannotInterrupt,
} from "./tokens";
export type { Token } from "./tokens";
export {
  indentWidth,
  leadingWs,
  trimBlankLines,
  dedent,
  joinNote,
  detectIndent,
  mostCommon,
} from "./whitespace";

export { TokenKind } from "./tokens";

export { ProtectedBlock } from "./fence";
