/** Markdown 能力具名入口；持久模型由 domain/document 定义。 */
export { COLOR_NAMES, MARKER_RE, splitBlockId, newBlockId, parseNodeColors, DEFAULT_STYLE, markerText, calloutToMarker, calloutFromMarker, splitMarker, mergeMarker, formatMarker } from "./syntax/markers";
export type { ColorName } from "./syntax/markers";
export { noteNeedsEscape, quoteListNote, unquoteListNote, blankAfterQuotedNotes, isEscapedNote, escapeNote, unescapeNote, normalizeNote } from "./syntax/notes";
export { frontmatterValue, setFrontmatterValue, fillTemplate, withFrontmatter } from "./syntax/frontmatter";
export { subtreeToList, parseClipboard, parseFragment } from "./clipboard/clipboard";
export type { ParseOptions, RootRule } from "./parse/options";
export { parseMarkdown, parseDocument } from "./parse/document-parse";
export { serializeMarkdown } from "./serialize/md-serialize";
export { normalizeKinds, convertLevelKind } from "./structure/structure";
export { headingTexts, strippedMarkerRenames, lineOfPath, pathAtLine, foldPlan, matchLine } from "./mapping/lines";
export { normalizeDocument, serializeDocument } from "./serialize/document-serialize";
