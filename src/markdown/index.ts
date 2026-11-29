/** Markdown 能力具名入口；持久模型由 domain/document 定义。 */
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
} from "@/src/markdown/syntax";
export type { ColorName } from "@/src/markdown/syntax";
export {
  noteNeedsEscape,
  quoteListNote,
  unquoteListNote,
  blankAfterQuotedNotes,
  isEscapedNote,
  escapeNote,
  unescapeNote,
  normalizeNote,
} from "@/src/markdown/syntax";
export {
  frontmatterValue,
  setFrontmatterValue,
  fillTemplate,
  withFrontmatter,
} from "@/src/markdown/syntax";
export { subtreeToList, parseClipboard, parseFragment } from "@/src/markdown/clipboard/clipboard";
export type { ParseOptions, RootRule } from "@/src/markdown/parse/options";
export { parseMarkdown, parseDocument } from "@/src/markdown/parse/document-parse";
export { serializeMarkdown } from "@/src/markdown/serialize/md-serialize";
export { normalizeKinds, convertLevelKind } from "@/src/markdown/structure/structure";
export {
  headingTexts,
  strippedMarkerRenames,
  lineOfPath,
  pathAtLine,
  foldPlan,
  matchLine,
} from "@/src/markdown/mapping/lines";
export { normalizeDocument, serializeDocument } from "@/src/markdown/serialize/document-serialize";
