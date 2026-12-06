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
} from "@/src/domain/markdown/syntax";
export type { ColorName } from "@/src/domain/markdown/syntax";
export {
  noteNeedsEscape,
  quoteListNote,
  unquoteListNote,
  blankAfterQuotedNotes,
  isEscapedNote,
  escapeNote,
  unescapeNote,
  normalizeNote,
} from "@/src/domain/markdown/syntax";
export {
  frontmatterValue,
  setFrontmatterValue,
  fillTemplate,
  withFrontmatter,
} from "@/src/domain/markdown/syntax";
export {
  subtreeToList,
  parseClipboard,
  parseFragment,
} from "@/src/domain/markdown/clipboard/clipboard";
export type { ParseOptions, RootRule } from "@/src/domain/markdown/parse/options";
export { parseMarkdown, parseDocument } from "@/src/domain/markdown/parse/document-parse";
export { serializeMarkdown } from "@/src/domain/markdown/serialize/md-serialize";
export { normalizeKinds, convertLevelKind } from "@/src/domain/markdown/structure/structure";
export {
  headingTexts,
  strippedMarkerRenames,
  lineOfPath,
  pathAtLine,
  foldPlan,
  matchLine,
} from "@/src/domain/markdown/mapping/lines";
export {
  normalizeDocument,
  serializeDocument,
} from "@/src/domain/markdown/serialize/document-serialize";
