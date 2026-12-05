/** content 能力的具名入口。 */
export { applyFormat, clearFormat } from "./format-apply";
export {
  HIGHLIGHT_COLORS,
  highlightColor,
  COLOR_OPEN_SRC,
  BG_OPEN_SRC,
  parseColorList,
  highlightOf,
  openTag,
  dropEmptyColors,
  applyInlineFormat,
} from "./format";
export { type InlineFormat, type FormatResult, HighlightColor } from "./format";
export { bareId, iconIdOf, isEmojiValue, displayEmoji } from "./icon-value";
export {
  formatSpans,
  revealed,
  guardHiddenMarks,
  balancedSlice,
  breakInsideFormats,
} from "./live-preview";
export { SpanKind, type FormatSpan, type TextEdit } from "./live-preview";
export { NODE_COLORS, persistentColor } from "./node-colors";
export { noteCardParts } from "./note-filter";
export { NoteCardFilter } from "./note-filter";
export { formatLines } from "./note-lines";
export {
  linkDestination,
  linkableLabel,
  pastedLink,
  isWebUrl,
  titleFromHtml,
  htmlCharset,
} from "./paste-link";
export { plainText } from "./plain-text";
export { parseCustomSplits, splitText, splitByPunctuation } from "./split";
export type { SplitRule, SplitResult, CustomSplit } from "./split";
export { TOKEN_RE } from "./tokens";
export { splitMixedWikiLinks } from "./split";
export { isImageTarget } from "./paste-link";
export {
  ANSWER_MARKER,
  MarkerGroupKind,
  MARKER_GROUPS,
  parseCustomMarkers,
  setCustomMarkers,
  splitMarkers,
  joinMarkers,
  toggleMarker,
  isAnswer,
  toggleTask,
  taskState,
} from "./markers";
export {
  noteHref,
  wikilinkOf,
  linkWholeText,
  linkRange,
  unlinkText,
  carryAcrossBreaks,
} from "./node-links";

export { TaskState } from "./markers";
export { InlineFormatKind } from "./format";
export { TaskToggleMode } from "./markers";
export { SplitKind } from "./split";

export type { DisplayIcon } from "./icon-value";
